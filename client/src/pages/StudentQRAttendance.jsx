import React, { useState, useEffect, useRef } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";
import {
  QrCode,
  Camera,
  CheckCircle,
  XCircle,
  Clock,
  ShieldCheck,
  RefreshCw
} from "lucide-react";

import api from "../services/api";
import "./StudentQRAttendance.css";

const StudentQRAttendance = () => {
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [attendance, setAttendance] = useState(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const scannerRef = useRef(null);
  const processingRef = useRef(false);

  // SHOW MESSAGE
  const showMessage = (text, type) => {
    setMessage(text);
    setMessageType(type);
  };

  // QR SCAN SUCCESS
  const handleScanSuccess = async (decodedText) => {
    if (processingRef.current) return;

    processingRef.current = true;
    setProcessing(true);

    try {
      let qrData;

      try {
        qrData = JSON.parse(decodedText);
      } catch {
        throw new Error("Invalid attendance QR Code.");
      }

      if (!qrData.sessionId || !qrData.token) {
        throw new Error("Invalid QR Code information.");
      }

      // STOP SCANNER
      if (scannerRef.current) {
        try {
          await scannerRef.current.clear();
        } catch (error) {
          console.log("Scanner cleanup:", error);
        }

        scannerRef.current = null;
      }

      setScanning(false);

      // SEND ATTENDANCE TO BACKEND
      const response = await api.post(
        "/qr-attendance/check-in",
        {
          sessionId: qrData.sessionId,
          token: qrData.token
        }
      );

      if (response.data.success) {
        setAttendance(response.data);
        showMessage(
          response.data.message ||
          "Attendance marked successfully!",
          "success"
        );
      } else {
        throw new Error(
          response.data.message || "Attendance failed."
        );
      }

    } catch (error) {
      console.error("QR Attendance Error:", error);

      showMessage(
        error.response?.data?.message ||
        error.message ||
        "Unable to mark attendance.",
        "error"
      );

      setAttendance(null);

    } finally {
      setProcessing(false);
    }
  };

  // QR SCAN ERROR
  const handleScanError = (errorMessage) => {
    // Normal camera scanning errors are ignored.
  };

  // START SCANNER
  const startScanner = () => {
    setAttendance(null);
    setMessage("");
    setScanning(true);
  };

  // INITIALIZE CAMERA
  useEffect(() => {
    if (!scanning) return;

    const timer = setTimeout(() => {
      const scanner = new Html5QrcodeScanner(
        "student-qr-reader",
        {
          fps: 10,
          qrbox: {
            width: 250,
            height: 250
          },
          aspectRatio: 1,
          rememberLastUsedCamera: true
        },
        false
      );

      scannerRef.current = scanner;

      scanner.render(
        handleScanSuccess,
        handleScanError
      );

    }, 300);

    return () => {
      clearTimeout(timer);

      if (scannerRef.current) {
        scannerRef.current.clear().catch(() => {});
        scannerRef.current = null;
      }
    };

  }, [scanning]);

  // RESET PAGE
  const resetAttendance = () => {
    setAttendance(null);
    setMessage("");
    processingRef.current = false;
    setScanning(false);
  };

  return (
    <div className="student-qr-page">

      {/* HEADER */}
      <div className="student-qr-header">

        <div>
          <div className="student-qr-heading">
            <QrCode size={30} />

            <h1>QR Attendance</h1>
          </div>

          <p>
            Scan your teacher's QR code to mark your
            class attendance.
          </p>
        </div>

        <div className="student-qr-security">
          <ShieldCheck size={18} />
          Secure Attendance
        </div>

      </div>

      {/* INFORMATION CARDS */}
      <div className="student-qr-info-grid">

        <div className="student-qr-info-card">
          <div className="student-qr-icon blue">
            <QrCode size={23} />
          </div>

          <div>
            <h3>QR Attendance</h3>
            <p>Scan dynamic QR code</p>
          </div>
        </div>

        <div className="student-qr-info-card">
          <div className="student-qr-icon green">
            <ShieldCheck size={23} />
          </div>

          <div>
            <h3>Secure System</h3>
            <p>One attendance per session</p>
          </div>
        </div>

        <div className="student-qr-info-card">
          <div className="student-qr-icon orange">
            <Clock size={23} />
          </div>

          <div>
            <h3>Real Time</h3>
            <p>Instant attendance verification</p>
          </div>
        </div>

      </div>

      {/* MAIN SCANNER */}
      <div className="student-qr-main-card">

        <div className="student-qr-card-header">
          <div>
            <h2>Scan Attendance QR Code</h2>

            <p>
              Place the QR code inside the camera scanning
              area.
            </p>
          </div>

          <Camera size={28} />
        </div>

        {/* ALERT */}
        {message && (
          <div
            className={`student-qr-alert ${
              messageType === "success"
                ? "success"
                : "error"
            }`}
          >
            {messageType === "success" ? (
              <CheckCircle size={20} />
            ) : (
              <XCircle size={20} />
            )}

            <span>{message}</span>
          </div>
        )}

        {/* SUCCESS RESULT */}
        {attendance && (
          <div className="student-qr-success-box">

            <CheckCircle size={55} />

            <h2>Attendance Successful!</h2>

            <p>
              Your attendance has been recorded.
            </p>

            {attendance.attendance && (
              <div className="student-qr-result-details">

                <p>
                  <strong>Status:</strong> Present
                </p>

                <p>
                  <strong>Time:</strong>{" "}
                  {attendance.attendance.markedAt
                    ? new Date(
                        attendance.attendance.markedAt
                      ).toLocaleString()
                    : new Date().toLocaleString()}
                </p>

              </div>
            )}

            <button
              className="student-qr-btn secondary"
              onClick={resetAttendance}
            >
              <RefreshCw size={17} />
              Scan Another QR
            </button>

          </div>
        )}

        {/* PROCESSING */}
        {processing && (
          <div className="student-qr-processing">
            <div className="student-qr-loader"></div>

            <h3>Verifying Attendance...</h3>

            <p>Please wait while we process your request.</p>
          </div>
        )}

        {/* CAMERA SCANNER */}
        {!attendance && !processing && (

          <>

            {scanning ? (

              <div className="student-qr-scanner-container">

                <div
                  id="student-qr-reader"
                  className="student-qr-reader"
                ></div>

                <p className="student-qr-camera-tip">
                  Keep the QR code inside the scanning area.
                </p>

                <button
                  className="student-qr-btn danger"
                  onClick={() => setScanning(false)}
                >
                  Stop Scanner
                </button>

              </div>

            ) : (

              <div className="student-qr-start">

                <div className="student-qr-big-icon">
                  <QrCode size={75} />
                </div>

                <h2>Ready to Scan?</h2>

                <p>
                  Make sure your teacher has started an
                  attendance session.
                </p>

                <button
                  className="student-qr-btn primary"
                  onClick={startScanner}
                >
                  <Camera size={20} />
                  Open Camera & Scan QR
                </button>

              </div>

            )}

          </>

        )}

      </div>

      {/* INSTRUCTIONS */}
      <div className="student-qr-instructions">

        <h2>How to Mark Attendance?</h2>

        <div className="student-qr-steps">

          <div>
            <span>01</span>
            <h3>Open Scanner</h3>
            <p>Click the Open Camera button.</p>
          </div>

          <div>
            <span>02</span>
            <h3>Scan QR Code</h3>
            <p>Scan the QR displayed by your teacher.</p>
          </div>

          <div>
            <span>03</span>
            <h3>Verify Attendance</h3>
            <p>Wait for server verification.</p>
          </div>

          <div>
            <span>04</span>
            <h3>Attendance Done</h3>
            <p>Your attendance is saved successfully.</p>
          </div>

        </div>

      </div>

    </div>
  );
};

export default StudentQRAttendance;