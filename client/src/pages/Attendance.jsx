import React, { useRef, useState, useEffect } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import Sidebar from '../components/Sidebar';

// 🔒 REPLACE WITH YOUR REAL CAMPUS COORDINATES
const CAMPUS_LAT = 6.927079;   // <-- PUT YOUR LATITUDE
const CAMPUS_LNG = 79.861244;  // <-- PUT YOUR LONGITUDE
const ALLOWED_RADIUS = 200;    // meters allowed radius

const Attendance = () => {
    const webcamRef = useRef(null);
    const [status, setStatus] = useState('Initializing System...');
    const [loading, setLoading] = useState(false);
    const [location, setLocation] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const token = localStorage.getItem('token');
    const [user] = useState(() => JSON.parse(localStorage.getItem('user')) || {});
    const [subject, setSubject] = useState('');
    const [timetable, setTimetable] = useState([]);

    // 📏 Haversine Distance Function
    const getDistanceFromLatLonInMeters = (lat1, lon1, lat2, lon2) => {
        const R = 6371e3;
        const φ1 = lat1 * Math.PI / 180;
        const φ2 = lat2 * Math.PI / 180;
        const Δφ = (lat2 - lat1) * Math.PI / 180;
        const Δλ = (lon2 - lon1) * Math.PI / 180;

        const a =
            Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    };

    // 📍 Get GPS with Permission Check
    useEffect(() => {
        const getLocation = async () => {
            if (!navigator.geolocation) {
                setErrorMsg("Geolocation not supported.");
                return;
            }

            try {
                const permission = await navigator.permissions.query({ name: "geolocation" });

                if (permission.state === "denied") {
                    setErrorMsg("⚠️ Location blocked. Enable GPS in browser settings.");
                    return;
                }

                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        setLocation({
                            latitude: position.coords.latitude,
                            longitude: position.coords.longitude
                        });
                        setStatus("GPS Verified");
                        setErrorMsg('');
                    },
                    (error) => {
                        setErrorMsg("⚠️ GPS Permission Denied.");
                        console.error(error);
                    },
                    { enableHighAccuracy: true, timeout: 10000 }
                );

            } catch (err) {
                console.error(err);
            }
        };

        getLocation();
    }, []);

    const markAttendance = async () => {
        if (!subject) {
            setErrorMsg('Please select subject.');
            return;
        }

        if (!location) {
            setErrorMsg("GPS required to mark attendance.");
            return;
        }

        // 📍 Check Campus Distance
        const distance = getDistanceFromLatLonInMeters(
            location.latitude,
            location.longitude,
            CAMPUS_LAT,
            CAMPUS_LNG
        );

        if (distance > ALLOWED_RADIUS) {
            setErrorMsg("❌ Outside campus. Attendance blocked.");
            setStatus("Unauthorized Location");
            return;
        }

        const imageSrc = webcamRef.current.getScreenshot();
        if (!imageSrc) return;

        setLoading(true);
        setStatus('Verifying Face & Location...');

        try {
            const payload = {
                imageBase64: imageSrc,
                subject: subject,
                latitude: location.latitude,
                longitude: location.longitude
            };

            const res = await axios.post(
                `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/attendance/mark-face`,
                payload,
                { headers: { 'x-auth-token': token } }
            );

            setStatus(`✅ ${res.data.msg}`);
            setErrorMsg('');

        } catch (err) {
            setStatus('❌ Verification Failed');
            setErrorMsg(err.response?.data?.msg || 'Server Error');
        } finally {
            setLoading(false);
        }
    };

    const distanceFromCampus = location
        ? Math.round(
            getDistanceFromLatLonInMeters(
                location.latitude,
                location.longitude,
                CAMPUS_LAT,
                CAMPUS_LNG
            )
        )
        : null;

    return (
        <div className="flex min-h-screen bg-gray-50">
            <Sidebar />
            <div className="flex-1 md:ml-64 p-8">

                <h1 className="text-3xl font-bold mb-6">Biometric Attendance</h1>

                <div className="flex flex-col items-center">

                    <Webcam
                        audio={false}
                        ref={webcamRef}
                        screenshotFormat="image/jpeg"
                        width={640}
                        height={480}
                        className="rounded-lg shadow-lg mb-6"
                    />

                    <h2 className="text-xl font-semibold mb-2">{status}</h2>

                    {location && (
                        <>
                            <p className="text-sm text-gray-600">
                                Your Location: {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                            </p>
                            <p className="text-sm text-blue-600 font-bold">
                                Distance from Campus: {distanceFromCampus} meters
                            </p>
                        </>
                    )}

                    {errorMsg && (
                        <div className="mt-4 text-red-600 font-semibold">
                            ⚠️ {errorMsg}
                        </div>
                    )}

                    <button
                        onClick={markAttendance}
                        disabled={loading}
                        className="mt-6 px-6 py-3 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700"
                    >
                        {loading ? "Processing..." : "Mark Attendance"}
                    </button>

                </div>
            </div>
        </div>
    );
};

export default Attendance;
