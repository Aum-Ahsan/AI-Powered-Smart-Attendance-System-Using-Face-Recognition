from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import torch
import numpy as np
import cv2
import base64
from io import BytesIO
from PIL import Image
from facenet_pytorch import MTCNN, InceptionResnetV1
import logging

# -------------------- Logging --------------------
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# -------------------- FastAPI Setup --------------------
app = FastAPI(title="AI Face Recognition Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Change to frontend URL in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------- Device Setup --------------------
device = torch.device("cuda:0" if torch.cuda.is_available() else "cpu")
logger.info(f"Using device: {device}")

# -------------------- Load Models --------------------
try:
    mtcnn = MTCNN(keep_all=False, margin=20, device=device)
    resnet = InceptionResnetV1(pretrained="vggface2").eval().to(device)
    logger.info("Models loaded successfully")
except Exception as e:
    logger.error(f"Model loading failed: {e}")
    raise RuntimeError("Model initialization failed")

# -------------------- Request Models --------------------
class FaceRequest(BaseModel):
    image_base64: str

class VerifyRequest(BaseModel):
    image_base64: str
    stored_embedding: list

# -------------------- Helper Functions --------------------
def base64_to_image(base64_string: str):
    try:
        if "base64," in base64_string:
            base64_string = base64_string.split("base64,")[1]
        image_data = base64.b64decode(base64_string)
        return Image.open(BytesIO(image_data)).convert("RGB")
    except Exception as e:
        logger.error(f"Base64 decode error: {e}")
        raise HTTPException(status_code=400, detail="Invalid image format")

def detect_liveness(pil_image):
    """
    Enhanced liveness check using Laplacian variance to detect replay attacks.
    Screens and physical photos typically lose high-frequency textural detail 
    compared to real human skin, or they present as out-of-focus/blurry.
    """
    img_cv = cv2.cvtColor(np.array(pil_image), cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(img_cv, cv2.COLOR_BGR2GRAY)
    
    # Calculate Laplacian variance - a measure of 'focus' and 'detail'
    laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
    
    # 55.0 is a balanced threshold. Real faces in decent lighting are > 100.
    # Mobile screens or printed photos often show lower variance when captured by another camera.
    is_live = laplacian_var > 55.0
    
    # Normalized score (0.0 to 1.0) for metadata
    score = min(laplacian_var / 500.0, 1.0)
    
    if not is_live:
        logger.warning(f"🚨 Spoof/Blur Rejected! Laplacian Var: {laplacian_var:.2f}")
    else:
        logger.info(f"✅ Liveness Passed. Score: {score:.2f} (Var: {laplacian_var:.2f})")
        
    return is_live, score

# -------------------- Routes --------------------
@app.get("/")
def root():
    return {"status": "AI Service Running", "model": "facenet-pytorch"}

@app.post("/extract-embedding")
async def extract_embedding(request: FaceRequest):
    try:
        img = base64_to_image(request.image_base64)

        boxes, _ = mtcnn.detect(img)
        if boxes is None:
            raise HTTPException(status_code=400, detail="No face detected")

        box = [int(max(0, b)) for b in boxes[0]]
        face_crop = img.crop((box[0], box[1], box[2], box[3]))
        is_live, liveness_score = detect_liveness(face_crop)

        if not is_live:
            logger.warning(f"Spoof rejected with score {liveness_score}")
            raise HTTPException(status_code=400, detail="Possible spoof or blurry image.")

        # Extract embedding
        face_tensor = mtcnn(img)
        if face_tensor is None:
            raise HTTPException(status_code=400, detail="Face processing failed")

        if len(face_tensor.shape) == 3:
            face_tensor = face_tensor.unsqueeze(0)
        face_tensor = face_tensor.to(device)

        with torch.no_grad():
            embedding = resnet(face_tensor).detach().cpu().numpy().flatten()

        embedding /= np.linalg.norm(embedding) + 1e-10
        return {"success": True, "embedding": embedding.tolist(), "liveness_score": liveness_score}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Embedding error: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

@app.post("/verify-face")
async def verify_face(request: VerifyRequest):
    try:
        img = base64_to_image(request.image_base64)

        boxes, _ = mtcnn.detect(img)
        if boxes is None:
            return {"success": False, "matched": False, "confidence": 0.0, "message": "No face detected"}

        box = [int(max(0, b)) for b in boxes[0]]
        face_crop = img.crop((box[0], box[1], box[2], box[3]))
        is_live, liveness_score = detect_liveness(face_crop)

        if not is_live:
            return {"success": False, "matched": False, "confidence": 0.0, "liveness_score": liveness_score,
                    "message": "Spoof detected or unclear"}

        face_tensor = mtcnn(img)
        if face_tensor is None:
            return {"success": False, "matched": False, "message": "Face processing failed"}

        if len(face_tensor.shape) == 3:
            face_tensor = face_tensor.unsqueeze(0)
        face_tensor = face_tensor.to(device)

        with torch.no_grad():
            current_embedding = resnet(face_tensor).detach().cpu().numpy().flatten()
        current_embedding /= np.linalg.norm(current_embedding) + 1e-10

        stored_embedding = np.array(request.stored_embedding, dtype=np.float32)
        stored_embedding /= np.linalg.norm(stored_embedding) + 1e-10

        similarity = float(np.dot(current_embedding, stored_embedding))
        matched = similarity >= 0.82

        return {"success": True, "matched": bool(matched), "confidence": similarity,
                "liveness_score": liveness_score,
                "message": "Face verified" if matched else "Face mismatch"}

    except Exception as e:
        logger.error(f"Verification error: {e}")
        raise HTTPException(status_code=500, detail=f"Error verifying face: {str(e)}")

# -------------------- Run Server --------------------
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
