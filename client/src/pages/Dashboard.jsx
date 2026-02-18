// import { useEffect, useRef, useState, useCallback } from 'react';
// import * as faceapi from 'face-api.js';
// import axios from 'axios';
// import { useNavigate } from 'react-router-dom';
// import Sidebar from '../components/Sidebar';

// const Dashboard = () => {
//   const videoRef = useRef();
//   const navigate = useNavigate();
//   const [user] = useState(() => JSON.parse(localStorage.getItem('user')) || {});
//   const token = localStorage.getItem('token');

//   // State
//   const [cameraActive, setCameraActive] = useState(false);
//   const [status, setStatus] = useState('Idle');
//   const [statusColor, setStatusColor] = useState('text-slate-300');
//   const [timetable, setTimetable] = useState([]);
//   const [activeClass, setActiveClass] = useState(null);
//   const [referenceDescriptor, setReferenceDescriptor] = useState(null);
//   const [markedSubjects, setMarkedSubjects] = useState([]);

//   // 🔐 Password Change State
//   const [showPasswordModal, setShowPasswordModal] = useState(false);
//   const [passData, setPassData] = useState({ currentPassword: '', newPassword: '' });
//   const [msgPopup, setMsgPopup] = useState(null); // Reuse for success/error alerts

//   // Date Helpers
//   const getTodayName = () => {
//     const day = new Date().toLocaleDateString('en-US', { weekday: 'long' });
//     if (day === 'Saturday') return 'Saturday (Special)';
//     if (day === 'Sunday') return 'Sunday (Special)';
//     return day;
//   };
//   const [selectedDay, setSelectedDay] = useState(getTodayName());
//   const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday (Special)', 'Sunday (Special)'];

//   // 2. FETCH TIMETABLE
//   const fetchStudentTimetable = useCallback(async () => {
//     if (user?.faculty && user?.department && user?.year) {
//       try {
//         const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/timetable/get`, {
//           params: { faculty: user.faculty, department: user.department, year: user.year }
//         });
//         setTimetable(res.data);
//       } catch (err) { console.error(err); }
//     }
//   }, [user?.faculty, user?.department, user?.year]);

//   const fetchTodayAttendance = useCallback(async () => {
//     if (!user?.id) return;
//     try {
//       const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/attendance/student/${user.id}`);
//       const subjectsDone = res.data.map(record => record.subject);
//       setMarkedSubjects(subjectsDone);
//     } catch (err) { console.error("Could not fetch today's attendance", err); }
//   }, [user?.id]);

//   // 1. SETUP ON LOAD
//   useEffect(() => {
//     if (!user) { navigate('/'); return; }

//     const loadResources = async () => {
//       if (window.faceapiModelsLoaded) {
//         setStatus('Ready');
//         return;
//       }
//       try {
//         setStatus('Loading AI Models...');
//         const MODEL_URL = '/models';

//         await Promise.all([
//           faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
//           faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
//           faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
//           faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL)
//         ]);
//         window.faceapiModelsLoaded = true;

//         if (user?.faceImage) {
//           const imgUrl = `${import.meta.env.VITE_API_BASE_URL}/uploads/${user.faceImage}`;
//           try {
//             const img = await faceapi.fetchImage(imgUrl);
//             const detection = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();
//             if (detection) {
//               setReferenceDescriptor(detection.descriptor);
//               setStatus('Ready');
//             } else {
//               setStatus('Error: No face found in profile photo.');
//               setStatusColor('text-red-400');
//             }
//           } catch (err) {
//             console.error(err);
//             setStatus('Error loading profile photo.');
//             setStatusColor('text-red-400');
//           }
//         } else {
//           setStatus('Ready'); // Or warning
//         }
//       } catch (err) {
//         console.error(err);
//         setStatus('Failed to load AI Models.');
//         setStatusColor('text-red-400');
//       }
//     };

//     const init = async () => {
//       await loadResources();
//       await fetchStudentTimetable();
//       await fetchTodayAttendance();
//     };
//     init();
//   }, [navigate, fetchStudentTimetable, fetchTodayAttendance, user.id, user.faceImage]);


//   // 3. CAMERA CONTROLS
//   const startCamera = () => {
//     setCameraActive(true);
//     setStatus('Starting Camera...');
//     setStatusColor('text-slate-300');
//     navigator.mediaDevices.getUserMedia({ video: true })
//       .then((stream) => {
//         if (videoRef.current) videoRef.current.srcObject = stream;
//         setStatus('Camera Ready. Click Capture to Verify.');
//       })
//       .catch(() => {
//         setStatus('Camera Permission Denied');
//         setStatusColor('text-red-400');
//         setCameraActive(false);
//       });
//   };

//   const stopCamera = () => {
//     if (videoRef.current && videoRef.current.srcObject) {
//       videoRef.current.srcObject.getTracks().forEach(track => track.stop());
//     }
//     setCameraActive(false);
//   };

//   // 4. CAPTURE & VERIFY
//   const handleCaptureAndVerify = async () => {
//     if (!videoRef.current || !referenceDescriptor) return;

//     setStatus('Verifying...');
//     setStatusColor('text-theme-gold');

//     // Detect face
//     const detection = await faceapi.detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
//       .withFaceLandmarks()
//       .withFaceDescriptor();

//     if (detection) {
//       const distance = faceapi.euclideanDistance(detection.descriptor, referenceDescriptor);

//       if (distance < 0.5) {
//         await markAttendance();
//       } else {
//         setStatus('❌ Verification Failed: Face Mismatch');
//         setStatusColor('text-red-400 font-bold');
//         setTimeout(() => {
//           setStatus('Try Again. Look straight at camera.');
//           setStatusColor('text-slate-300');
//         }, 3000);
//       }
//     } else {
//       setStatus('❌ No face detected. Adjust lighting.');
//       setStatusColor('text-red-400 font-bold');
//       setTimeout(() => {
//         setStatus('Try Again.');
//         setStatusColor('text-slate-300');
//       }, 3000);
//     }
//   };

//   // 5. MARK ATTENDANCE
//   const markAttendance = async () => {
//     try {
//       const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/attendance/mark`, {
//         studentId: user.id,
//         subject: activeClass.subject,
//         confidence: 99
//       });

//       if (res.data.status === 'late') {
//         setStatus(res.data.msg);
//         setStatusColor('text-amber-400 font-bold');
//       } else {
//         setStatus(res.data.msg);
//         setStatusColor('text-theme-teal font-bold');
//       }

//       setMarkedSubjects(prev => [...prev, activeClass.subject]);

//       setTimeout(() => {
//         stopCamera();
//         setActiveClass(null);
//         setStatus('Ready');
//         setStatusColor('text-slate-300');
//       }, 3000);

//     } catch (err) {
//       if (err.response && err.response.data && err.response.data.msg) {
//         setStatus(`⚠️ ${err.response.data.msg}`);
//         if (err.response.data.msg.includes('finished') || err.response.data.msg.includes('No class')) {
//           setStatusColor('text-red-400 font-bold');
//         } else {
//           setStatusColor('text-amber-400');
//         }
//       } else {
//         setStatus('Error marking attendance');
//         setStatusColor('text-red-400');
//       }
//     }
//   };

//   // 6. PASSWORD CHANGE HANDLER
//   const handleChangePassword = async (e) => {
//     e.preventDefault();
//     try {
//       await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/auth/change-password`, passData, {
//         headers: { 'x-auth-token': token }
//       });
//       setMsgPopup({ type: 'success', title: 'Password Changed', msg: 'Your password has been updated securely.' });
//       setShowPasswordModal(false);
//       setPassData({ currentPassword: '', newPassword: '' });
//       // Auto close success popup
//       setTimeout(() => setMsgPopup(null), 3000);
//     } catch (err) {
//       setMsgPopup({ type: 'error', title: 'Failed', msg: err.response?.data?.msg || 'Could not change password' });
//     }
//   };

//   const handleLogout = () => {
//     stopCamera();
//     localStorage.clear();
//     navigate('/');
//   };

//   const filteredClasses = timetable.filter(t => t.day === selectedDay);

//   return (
//     <div className="flex min-h-screen bg-[var(--bg-primary-main)]">
//       <Sidebar />
//       <div className="flex-1 md:ml-64 p-8 relative z-10 flex flex-col md:flex-row gap-8">

//         {/* LEFT: INTERACTION ZONE */}
//         <div className="flex-1 space-y-6">
//           <div className="glass-card flex flex-col md:flex-row justify-between items-center p-8 !mb-0 gap-6 border-l-8 border-l-brand-primary">
//             <div>
//               <h1 className="text-3xl font-extrabold text-brand-primary tracking-tight">Academic Overview</h1>
//               <p className="text-slate-500 font-medium mt-1">{user.name} • {user.faculty} • {user.department}</p>
//             </div>
//             <div className="flex gap-4">
//               <button onClick={() => setShowPasswordModal(true)} className="btn-ghost text-xs px-6 py-2 uppercase tracking-widest font-bold">
//                 Security Settings
//               </button>
//               <button onClick={handleLogout} className="px-6 py-2 rounded-lg text-xs font-bold uppercase tracking-widest text-red-500 border border-red-100 hover:bg-red-50 transition-all">
//                 Logout
//               </button>
//             </div>
//           </div>

//           <div className={`glass-card p-4 relative overflow-hidden flex flex-col items-center justify-center min-h-[400px] transition-all duration-300 ${activeClass ? 'border-theme-gold shadow-[0_0_30px_rgba(191,161,129,0.15)]' : ''}`}>

//             <div className="absolute top-4 left-4 z-20 bg-white/90 px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm border border-slate-100 flex items-center gap-2">
//               <span className="w-2 h-2 rounded-full bg-brand-primary animate-pulse"></span>
//               Status: <span className={statusColor}>{status}</span>
//             </div>

//             {!activeClass && (
//               <div className="text-center text-slate-500 animate-pulse">
//                 <div className="text-6xl mb-4">👈</div>
//                 <p className="text-lg">Select a class from the list</p>
//                 <p className="text-sm">to mark attendance</p>
//               </div>
//             )}

//             {activeClass && !cameraActive && (
//               <div className="text-center p-12">
//                 <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-3xl shadow-inner uppercase font-bold text-brand-primary border border-slate-100 italic">
//                   {activeClass.subject.charAt(0)}
//                 </div>
//                 <h2 className="text-3xl font-black mb-2 text-brand-primary tracking-tight">{activeClass.subject}</h2>
//                 <p className="text-slate-500 font-semibold mb-8 uppercase tracking-widest text-xs">{activeClass.startTime} - {activeClass.endTime}</p>
//                 <button onClick={startCamera} className="btn-primary px-10 py-4 text-sm uppercase tracking-[0.2em] font-black shadow-xl shadow-brand-primary/20">
//                   📷 Start AI Verification
//                 </button>
//               </div>
//             )}

//             {activeClass && cameraActive && (
//               <div className="w-full h-full flex flex-col items-center">
//                 <video ref={videoRef} autoPlay muted className="rounded-xl w-full max-h-[350px] object-cover mb-4 border-2 border-theme-gold/50 shadow-2xl" />
//                 <div className="flex gap-4">
//                   <button onClick={handleCaptureAndVerify} className="btn-primary px-6 py-2 rounded-full">
//                     📸 Capture & Verify
//                   </button>
//                   <button onClick={stopCamera} className="btn-ghost text-white border-white/30 hover:bg-white/10 px-6 py-2 rounded-full">
//                     Cancel
//                   </button>
//                 </div>
//               </div>
//             )}
//           </div>
//         </div>

//         {/* RIGHT: TIMETABLE */}
//         <div className="flex-1">
//           <div className="glass-card p-8 h-full bg-slate-50/30 border-dashed">
//             <h2 className="text-2xl font-black mb-8 text-brand-primary tracking-tight flex items-center gap-3">
//               <span className="p-2 bg-brand-primary text-white rounded-lg text-lg">📅</span>
//               Class Schedule
//             </h2>

//             <div className="flex gap-2 overflow-x-auto pb-6 mb-4 scrollbar-hide">
//               {daysOfWeek.map(day => (
//                 <button
//                   key={day}
//                   onClick={() => setSelectedDay(day)}
//                   className={`px-5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${selectedDay === day
//                     ? 'bg-brand-primary text-white shadow-lg shadow-brand-primary/20 scale-105'
//                     : 'bg-white text-slate-400 border border-slate-100 hover:border-brand-primary/50 hover:text-brand-primary'}`}
//                 >
//                   {day.replace(' (Special)', '')} {day.includes('Special') && '⭐'}
//                 </button>
//               ))}
//             </div>

//             <div className="space-y-4">
//               {filteredClasses.length > 0 ? (
//                 filteredClasses.map((cls) => {
//                   const isMarked = markedSubjects.includes(cls.subject);
//                   return (
//                     <div
//                       key={cls._id}
//                       onClick={() => {
//                         if (isMarked) {
//                           setActiveClass(null);
//                           setCameraActive(false);
//                           setStatus(`⚠️ Already attendance marked for ${cls.subject}`);
//                           setStatusColor('text-amber-400');
//                           return;
//                         }

//                         // TIME CHECK
//                         const now = new Date();
//                         const [startH, startM] = cls.startTime.split(':').map(Number);
//                         const [endH, endM] = cls.endTime.split(':').map(Number);
//                         const startTime = new Date(); startTime.setHours(startH, startM, 0);
//                         const endTime = new Date(); endTime.setHours(endH, endM, 0);

//                         if (now > endTime) {
//                           setActiveClass(null);
//                           setStatus('❌ Lecture is finished. Attendance closed.');
//                           setStatusColor('text-red-400 font-bold');
//                           return;
//                         }

//                         if (now < startTime) {
//                           setActiveClass(null);
//                           setStatus('⏳ Class has not started yet.');
//                           setStatusColor('text-amber-400');
//                           return;
//                         }

//                         setActiveClass(cls);
//                         setCameraActive(false);
//                         setStatus('Ready to mark attendance.');
//                         setStatusColor('text-slate-300');
//                       }}
//                       className={`p-5 rounded-xl border cursor-pointer transition-all group relative
//                         ${activeClass?._id === cls._id
//                           ? 'bg-white border-brand-primary border-2 shadow-xl shadow-brand-primary/10'
//                           : isMarked
//                             ? 'bg-emerald-50 border-emerald-100 opacity-80'
//                             : 'bg-white border-slate-100 hover:border-brand-primary hover:shadow-md'}`}
//                     >
//                       <div className="flex justify-between items-start mb-3">
//                         <h3 className={`font-black text-xl ${activeClass?._id === cls._id ? 'text-brand-primary' : 'text-slate-800'}`}>{cls.subject}</h3>

//                         {isMarked ? (
//                           <span className="bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full shadow-sm">
//                             Verified
//                           </span>
//                         ) : (
//                           <span className="bg-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-slate-200">
//                             {cls.startTime} - {cls.endTime}
//                           </span>
//                         )}
//                       </div>

//                       <div className="flex flex-col gap-2 text-sm text-slate-500 mt-4">
//                         <div className="flex items-center gap-3">
//                           <span className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-xs shadow-sm">👨‍🏫</span>
//                           <span className="font-semibold text-slate-700">{cls.lecturerName}</span>
//                         </div>
//                         <div className="flex items-center gap-3">
//                           <span className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-xs shadow-sm">📍</span>
//                           <span className="text-brand-primary font-bold">{cls.location || 'Lecture Hall 01'}</span>
//                         </div>
//                       </div>

//                     </div>
//                   );
//                 })
//               ) : <div className="text-center py-12 text-slate-500 italic">No classes scheduled for today.</div>}
//             </div>
//           </div>
//         </div>

//         {/* 🔐 PASSWORD CHANGE MODAL */}
//         {showPasswordModal && (
//           <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
//             <div className="glass-card w-full max-w-md relative p-8">
//               <button onClick={() => setShowPasswordModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white text-lg">✕</button>
//               <h2 className="text-xl font-bold mb-6 text-theme-gold text-center">Change Password</h2>

//               <form onSubmit={handleChangePassword} className="space-y-4">
//                 <div>
//                   <label className="text-sm text-slate-400 block mb-1">Current Password</label>
//                   <input
//                     type="password"
//                     className="input-field"
//                     value={passData.currentPassword}
//                     onChange={(e) => setPassData({ ...passData, currentPassword: e.target.value })}
//                     required
//                   />
//                 </div>
//                 <div>
//                   <label className="text-sm text-slate-400 block mb-1">New Password</label>
//                   <input
//                     type="password"
//                     className="input-field"
//                     value={passData.newPassword}
//                     onChange={(e) => setPassData({ ...passData, newPassword: e.target.value })}
//                     required
//                   />
//                 </div>
//                 <div className="flex gap-4 mt-6">
//                   <button type="button" onClick={() => setShowPasswordModal(false)} className="flex-1 btn-ghost border-slate-600 text-slate-400 hover:bg-slate-700 hover:text-white">Cancel</button>
//                   <button type="submit" className="flex-1 btn-primary">Update</button>
//                 </div>
//               </form>
//             </div>
//           </div>
//         )}

//         {/* 🔔 SUCCESS/ERROR POPUP */}
//         {msgPopup && (
//           <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
//             <div className={`glass-card w-full max-w-sm p-6 border-l-4 ${msgPopup.type === 'error' ? 'border-red-500' : 'border-emerald-500'} relative`}>
//               <h3 className={`text-xl font-bold mb-2 ${msgPopup.type === 'error' ? 'text-red-400' : 'text-emerald-400'}`}>
//                 {msgPopup.title}
//               </h3>
//               <p className="text-slate-300 mb-4">{msgPopup.msg}</p>
//               <button onClick={() => setMsgPopup(null)} className="w-full btn-ghost border-slate-600 hover:bg-slate-700 text-white text-sm">
//                 Close
//               </button>
//             </div>
//           </div>
//         )}

//       </div>
//     </div>
//   );
// };

// export default Dashboard;



















import { useEffect, useRef, useState, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';

const Dashboard = () => {
  const videoRef = useRef();
  const intervalRef = useRef(null); // For auto-verification interval
  const navigate = useNavigate();
  const [user] = useState(() => JSON.parse(localStorage.getItem('user')) || {});
  const token = localStorage.getItem('token');

  // State
  const [cameraActive, setCameraActive] = useState(false);
  const [status, setStatus] = useState('Idle');
  const [statusColor, setStatusColor] = useState('text-slate-300');
  const [timetable, setTimetable] = useState([]);
  const [activeClass, setActiveClass] = useState(null);
  const [referenceDescriptor, setReferenceDescriptor] = useState(null);
  const [markedSubjects, setMarkedSubjects] = useState([]);

  // 🔐 Password Change State
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passData, setPassData] = useState({ currentPassword: '', newPassword: '' });
  const [msgPopup, setMsgPopup] = useState(null);

  // Date Helpers
  const getTodayName = () => {
    const day = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    if (day === 'Saturday') return 'Saturday (Special)';
    if (day === 'Sunday') return 'Sunday (Special)';
    return day;
  };
  const [selectedDay, setSelectedDay] = useState(getTodayName());
  const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday (Special)', 'Sunday (Special)'];

  // Fetch Timetable
  const fetchStudentTimetable = useCallback(async () => {
    if (user?.faculty && user?.department && user?.year) {
      try {
        const config = { headers: { 'x-auth-token': localStorage.getItem('token') } };
        const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/timetable/get`, {
          params: { faculty: user.faculty, department: user.department, year: user.year },
          ...config
        });
        setTimetable(res.data);
      } catch (err) { console.error(err); }
    }
  }, [user?.faculty, user?.department, user?.year]);

  const fetchTodayAttendance = useCallback(async () => {
    if (!user?.id) return;
    try {
      const config = { headers: { 'x-auth-token': localStorage.getItem('token') } };
      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/attendance/student/${user.id}`, config);
      const subjectsDone = res.data.map(record => record.subject);
      setMarkedSubjects(subjectsDone);
    } catch (err) { console.error("Could not fetch today's attendance", err); }
  }, [user?.id]);

  // 1. SETUP ON LOAD
  useEffect(() => {
    if (!user) { navigate('/'); return; }

    const fetchReferenceEmbedding = async () => {
      if (!user?.faceImage) {
        setStatus('Error: No profile photo found');
        setStatusColor('text-red-400');
        return;
      }

      try {
        setStatus('Loading AI Models & Profile...');

        // 1. Fetch the image as blob first to avoid CORS issues if possible, or just use URL
        const imgUrl = `${import.meta.env.VITE_API_BASE_URL}/uploads/${user.faceImage}`;
        const imgRes = await fetch(imgUrl);
        const blob = await imgRes.blob();

        // 2. Convert to base64
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          const base64data = reader.result;

          try {
            // 3. Get embedding from AI service
            const aiRes = await axios.post('http://localhost:8000/extract-embedding', {
              image_base64: base64data
            });

            if (aiRes.data.success) {
              setReferenceDescriptor(aiRes.data.embedding);
              setStatus('Ready');
            } else {
              setStatus('Failed to extract face features');
              setStatusColor('text-red-400');
            }
          } catch (err) {
            console.error("AI Service Error:", err);
            setStatus('AI Service Unavailable');
            setStatusColor('text-red-400');
          }
        };
      } catch (err) {
        console.error("Profile Image Error:", err);
        setStatus('Error loading profile photo');
        setStatusColor('text-red-400');
      }
    };

    const init = async () => {
      await fetchReferenceEmbedding();
      await fetchStudentTimetable();
      await fetchTodayAttendance();
    };
    init();
  }, [navigate, fetchStudentTimetable, fetchTodayAttendance, user.id, user.faceImage]);

  // CAMERA CONTROLS
  const startCamera = () => {
    if (!referenceDescriptor) {
      setStatus('⚠️ AI Not Ready. Check Profile Photo.');
      setStatusColor('text-amber-400');
      return;
    }

    setCameraActive(true);
    setStatus('Starting Camera...');
    setStatusColor('text-slate-300');

    navigator.mediaDevices.getUserMedia({ video: true })
      .then((stream) => {
        if (videoRef.current) videoRef.current.srcObject = stream;
        setStatus('Camera Ready. Auto-verifying...');

        // Start auto-verification every 2 seconds
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = setInterval(handleAutoVerify, 2000);
      })
      .catch((err) => {
        console.error(err);
        setStatus('Camera Permission Denied');
        setStatusColor('text-red-400');
        setCameraActive(false);
      });
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
    setCameraActive(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  // AUTO VERIFY FACE WITH FASTAPI
  const handleAutoVerify = async () => {
    if (!videoRef.current || !activeClass) return;
    if (!referenceDescriptor) {
      setStatus('No reference face data');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const image_base64 = canvas.toDataURL('image/jpeg');

    try {
      setStatus('Verifying...');
      setStatusColor('text-theme-gold');

      // Use Python AI Service on port 8000
      const res = await axios.post('http://localhost:8000/verify-face', {
        image_base64,
        stored_embedding: referenceDescriptor // Use the pre-fetched embedding
      });

      if (res.data.matched) {
        await markAttendance();
        if (intervalRef.current) clearInterval(intervalRef.current);
      } else {
        // Show specific message (e.g., "Spoof detected") from AI service
        setStatus(`❌ ${res.data.message || 'Face mismatch'}`);
        setStatusColor('text-red-400 font-bold');
      }
    } catch (err) {
      // Don't log every error to console to avoid spam
      // setStatus('Error verifying face');
      setStatusColor('text-red-400');
    }
  };

  // MARK ATTENDANCE
  const markAttendance = async () => {
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/attendance/mark`, {
        studentId: user.id,
        subject: activeClass.subject,
        confidence: 99
      });

      setMarkedSubjects(prev => [...prev, activeClass.subject]);
      setStatus(res.data.msg);
      setStatusColor(res.data.status === 'late' ? 'text-amber-400 font-bold' : 'text-theme-teal font-bold');

      setTimeout(() => {
        stopCamera();
        setActiveClass(null);
        setStatus('Ready');
        setStatusColor('text-slate-300');
      }, 3000);
    } catch (err) {
      setStatus('Error marking attendance');
      setStatusColor('text-red-400');
      console.error(err);
    }
  };

  // PASSWORD CHANGE
  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/auth/change-password`, passData, {
        headers: { 'x-auth-token': token }
      });
      setMsgPopup({ type: 'success', title: 'Password Changed', msg: 'Your password has been updated securely.' });
      setShowPasswordModal(false);
      setPassData({ currentPassword: '', newPassword: '' });
      setTimeout(() => setMsgPopup(null), 3000);
    } catch (err) {
      setMsgPopup({ type: 'error', title: 'Failed', msg: err.response?.data?.msg || 'Could not change password' });
    }
  };

  const handleLogout = () => {
    stopCamera();
    localStorage.clear();
    navigate('/');
  };

  const filteredClasses = timetable.filter(t => t.day === selectedDay);

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary-main)]">
      <Sidebar />
      <div className="flex-1 md:ml-64 p-8 relative z-10 flex flex-col md:flex-row gap-8">

        {/* LEFT: INTERACTION ZONE */}
        <div className="flex-1 space-y-6">
          <div className="glass-card flex flex-col md:flex-row justify-between items-center p-6 !mb-0 gap-6 border-l-8 border-l-brand-primary bg-gradient-to-r from-white to-slate-50">
            <div>
              <h1 className="text-xl font-black text-brand-primary tracking-tighter uppercase italic">Academic Hub</h1>
              <p className="text-slate-500 font-bold mt-1 text-[10px] uppercase tracking-widest opacity-60">
                {user.name} • {user.faculty} • {user.department} • {user.year}
              </p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowPasswordModal(true)} className="p-3 bg-slate-100 text-slate-400 rounded-xl hover:bg-brand-primary hover:text-white transition-all shadow-inner" title="Security">
                ⚙️
              </button>
            </div>
          </div>

          <div className={`glass-card p-4 relative overflow-hidden flex flex-col items-center justify-center min-h-[400px] transition-all duration-300 ${activeClass ? 'border-theme-gold shadow-[0_0_30px_rgba(191,161,129,0.15)]' : ''}`}>
            <div className="absolute top-4 left-4 z-20 bg-white/90 px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-sm border border-slate-100 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-brand-primary animate-pulse"></span>
              Status: <span className={statusColor}>{status}</span>
            </div>

            {!activeClass && (
              <div className="text-center text-slate-500 animate-pulse">
                <div className="text-6xl mb-4">👈</div>
                <p className="text-lg">Select a class from the list</p>
                <p className="text-sm">to mark attendance</p>
              </div>
            )}

            {activeClass && !cameraActive && (
              <div className="text-center p-12">
                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-3xl shadow-inner uppercase font-bold text-brand-primary border border-slate-100 italic">
                  {activeClass.subject.charAt(0)}
                </div>
                <h2 className="text-3xl font-black mb-2 text-brand-primary tracking-tight">{activeClass.subject}</h2>
                <p className="text-slate-500 font-semibold mb-8 uppercase tracking-widest text-xs">{activeClass.startTime} - {activeClass.endTime}</p>
                <button onClick={startCamera} className="btn-primary px-10 py-4 text-sm uppercase tracking-[0.2em] font-black shadow-xl shadow-brand-primary/20">
                  📷 Start AI Verification
                </button>
              </div>
            )}

            {activeClass && cameraActive && (
              <div className="w-full h-full flex flex-col items-center">
                <video ref={videoRef} autoPlay muted className="rounded-xl w-full max-h-[350px] object-cover mb-4 border-2 border-theme-gold/50 shadow-2xl" />
                <p className="text-sm text-slate-300 mt-2">Auto-verifying face every 2 seconds...</p>
                <button onClick={stopCamera} className="btn-ghost text-white border-white/30 hover:bg-white/10 px-6 py-2 rounded-full mt-4">
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: TIMETABLE */}
        <div className="flex-1">
          <div className="glass-card p-6 h-full bg-slate-50/30 border-dashed">
            <h2 className="text-xl font-black mb-6 text-brand-primary tracking-tight flex items-center gap-3">
              <span className="p-1.5 bg-brand-primary text-white rounded-lg text-base">📅</span>
              Class Schedule
            </h2>

            <div className="flex gap-2 overflow-x-auto pb-4 mb-4 scrollbar-hide">
              {daysOfWeek.map(day => (
                <button
                  key={day}
                  onClick={() => setSelectedDay(day)}
                  className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${selectedDay === day
                    ? 'bg-brand-primary text-white shadow-lg shadow-brand-primary/20'
                    : 'bg-white text-slate-400 border border-slate-100 hover:border-brand-primary/50 hover:text-brand-primary'}`}
                >
                  {day.replace(' (Special)', '')} {day.includes('Special') && '⭐'}
                </button>
              ))}
            </div>

            <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-2 custom-scrollbar">
              {filteredClasses.length > 0 ? (
                filteredClasses.map((cls) => {
                  const isMarked = markedSubjects.includes(cls.subject);
                  return (
                    <div
                      key={cls._id}
                      onClick={() => {
                        if (isMarked) {
                          setActiveClass(null);
                          setCameraActive(false);
                          setStatus(`⚠️ Already marked for ${cls.subject}`);
                          setStatusColor('text-amber-400');
                          return;
                        }

                        const now = new Date();
                        const [startH, startM] = cls.startTime.split(':').map(Number);
                        const [endH, endM] = cls.endTime.split(':').map(Number);
                        const startTime = new Date(); startTime.setHours(startH, startM, 0);
                        const endTime = new Date(); endTime.setHours(endH, endM, 0);

                        const earlyArrival = new Date(startTime.getTime() - 30 * 60000);

                        if (now > endTime) {
                          setActiveClass(null);
                          setStatus('❌ Lecture is finished. Closed.');
                          setStatusColor('text-red-400 font-bold');
                          return;
                        }

                        if (now < earlyArrival) {
                          setActiveClass(null);
                          setStatus('⏳ Too early. Check-in starts 30m before.');
                          setStatusColor('text-amber-400 font-bold');
                          return;
                        }

                        setActiveClass(cls);
                        setCameraActive(false);
                        setStatus('Ready');
                        setStatusColor('text-slate-300');
                      }}
                      className={`p-5 rounded-xl border cursor-pointer transition-all group relative
                        ${activeClass?._id === cls._id
                          ? 'bg-white border-brand-primary border-2 shadow-lg shadow-brand-primary/10'
                          : isMarked
                            ? 'bg-emerald-50 border-emerald-100 opacity-80'
                            : 'bg-white border-slate-100 hover:border-brand-primary hover:shadow-md'}`}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <h3 className={`font-black text-lg uppercase tracking-tighter ${activeClass?._id === cls._id ? 'text-brand-primary' : 'text-slate-800'}`}>{cls.subject}</h3>

                        {isMarked ? (
                          <span className="bg-emerald-500 text-white text-xs font-black uppercase tracking-widest px-4 py-1.5 rounded-full shadow-lg shadow-emerald-500/20">
                            Verified
                          </span>
                        ) : (
                          <span className="bg-slate-100 text-slate-600 text-xs font-black uppercase tracking-widest px-4 py-1.5 rounded-full border border-slate-200">
                            {cls.startTime} - {cls.endTime}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-3 text-sm text-slate-500 mt-6">
                        <div className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-lg shadow-sm">👨‍🏫</span>
                          <span className="font-black text-slate-700 uppercase tracking-tight">{cls.lecturerName}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-lg shadow-sm">📍</span>
                          <span className="text-brand-primary font-black uppercase tracking-widest">{cls.location || 'Lecture Hall 01'}</span>
                        </div>
                      </div>

                    </div>
                  );
                })
              ) : <div className="text-center py-12 text-slate-400 font-bold italic">No classes scheduled for today.</div>}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
