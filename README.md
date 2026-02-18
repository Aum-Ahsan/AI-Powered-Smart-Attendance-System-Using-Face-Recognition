
# 🎓 Smart Attendance System – Enterprise Edition

### Version 2.0 | Production-Ready Intelligent Attendance Platform

---

## 🚀 Executive Summary

The **Smart Attendance System – Enterprise Edition** is an AI-powered academic attendance and analytics platform designed for universities and private institutes.

It integrates:

* AI Face Recognition with Liveness Detection
* GPS Geofencing
* Timetable Synchronization
* Leave & Workflow Automation
* Guardian Engagement Portal
* Real-Time Alerts
* Gamification System

Built for **security, scalability, and enterprise deployment**.

---

## 🏢 Target Market

* Universities
* Private Institutes
* Technical Colleges
* Training Centers

**Business Model:** B2B SaaS (Subscription-Based)

---

## ✨ Core Features

### 1️⃣ AI Face Recognition

* Biometric verification (no image storage)
* Liveness detection (anti-spoofing)
* <2 seconds verification
* Secure encrypted embeddings

**Benefit:** Eliminates proxy attendance.

---

### 2️⃣ GPS Campus Validation

* Geofencing using Haversine formula
* Configurable campus radius
* Mock location detection

**Benefit:** Ensures on-campus attendance only.

---

### 3️⃣ Timetable Integration

* Automatic subject detection
* Class-hour validation
* Grace period handling
* Present / Late / Absent logic

**Benefit:** Prevents time-based fraud.

---

### 4️⃣ Leave Management

* Document upload
* Lecturer approval workflow
* Auto attendance adjustment

**Benefit:** Fully paperless system.

---

### 5️⃣ Guardian Portal

* Weekly summaries
* Low attendance alerts (<80%)
* Privacy-focused opt-in

**Benefit:** Increased accountability.

---

### 6️⃣ Real-Time Alerts

* Automated weekly & daily notifications
* Lecturer and student alerts

**Benefit:** Early risk detection.

---

### 7️⃣ Gamification System

* Points & Levels (Bronze → Platinum)
* Leaderboards
* Achievement badges

**Benefit:** Improves attendance engagement.

---

## 🔐 Security

* JWT Authentication
* Encrypted biometric storage
* Input validation
* File upload protection
* GPS spoof detection

Built with modern web security standards.

---

## 🏗 System Architecture

* **Frontend:** React
* **Backend:** Node.js + Express
* **AI Service:** FastAPI
* **Database:** MongoDB
* **Email Service:** Nodemailer
* **Cache (Optional):** Redis

Designed for scalable production deployment.

---

# 📥 Installation Guide

### 🔗 Repository

```bash
git clone https://github.com/Aum-Ahsan/AI-Powered-Smart-Attendance-System-Using-Face-Recognition.git
cd AI-Powered-Smart-Attendance-System-Using-Face-Recognition
```

---

## 🛠 Requirements

* Node.js 18+
* Python 3.10+
* MongoDB 5.0+
* Gmail App Password (for email alerts)

---

## ⚙️ Setup Steps

### 1️⃣ Backend

```bash
cd server
npm install
```

---

### 2️⃣ AI Service

```bash
cd ai-service
python -m venv venv
venv\Scripts\activate   # Windows
pip install -r requirements.txt
```

---

### 3️⃣ Configure Environment

Edit `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/smart_attendance
JWT_SECRET=your_secret

AI_SERVICE_URL=http://localhost:8000

CAMPUS_LATITUDE=your_lat
CAMPUS_LONGITUDE=your_lon
CAMPUS_RADIUS_METERS=500

EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
```

---

### 4️⃣ Start Services

**Terminal 1 – AI Service**

```bash
cd ai-service
python main.py
```

**Terminal 2 – Backend**

```bash
cd server
npm start
```

**Terminal 3 – Frontend**

```bash
cd client
npm install
npm run dev
```

---

## 🌐 Access URLs

* Frontend → [http://localhost:5173](http://localhost:5173)
* Backend → [http://localhost:5000](http://localhost:5000)
* AI Docs → [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 💰 Business Model

* Annual License: LKR 50,000+ per institution
* Per Student: LKR 200 per semester
* Enterprise Subscription Model

---

## 📈 Future Roadmap

* AI dropout prediction
* Mobile application
* Multi-tenant cloud SaaS
* Advanced analytics dashboard

---

# 🎯 Conclusion

The **Smart Attendance System – Enterprise Edition** is a secure, intelligent, and scalable academic management solution combining:

✔ Artificial Intelligence
✔ Geolocation Security
✔ Workflow Automation
✔ Stakeholder Engagement
✔ Gamified Motivation

**Status:** Production Ready
**Model:** Scalable SaaS
**Market Fit:** High Demand
