
import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import api from "../services/api";

import {
  Camera,
  QrCode,
  CheckCircle,
  AlertCircle,
  RefreshCw
} from "lucide-react";

import "./StudentQRScanner.css";

function StudentQRScanner() {
  const scannerRef = useRef(null);
  const processingRef = useRef(false);
  const mountedRef = useRef(true);

  const [scanning, setScanning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  // =====================================
  // STOP CAMERA
  // =====================================

  const stopScanner = async () => {
    const scanner = scannerRef.current;

    if (!scanner) return;

    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }

      await scanner.clear();

    } catch (error) {
      console.error("Scanner cleanup:", error);

    } finally {
      scannerRef.current = null;

      if (mountedRef.current) {
        setScanning(false);
      }
    }
  };

  // =====================================
  // SUBMIT ATTENDANCE
  // =====================================

  const submitAttendance = async (decodedText) => {
    if (processingRef.current) return;

    processingRef.current = true;

    try {
      setLoading(true);
      setMessage("");
      setMessageType("");

      const qrData = JSON.parse(decodedText);

      if (!qrData.sessionId || !qrData.token) {
        throw new Error("Invalid QR Code.");
      }

      await stopScanner();

      const response = await api.post(
        "/qr-attendance/check-in",
        {
          sessionId: qrData.sessionId,
          token: qrData.token
        }
      );

      if (!mountedRef.current) return;

      setMessage(
        response.data.message ||
        "Attendance submitted successfully!"
      );

      setMessageType("success");

    } catch (error) {
      if (!mountedRef.current) return;

      setMessage(
        error.response?.data?.message ||
        error.message ||
        "Attendance submission failed."
      );

      setMessageType("error");

    } finally {
      processingRef.current = false;

      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  // =====================================
  // START CAMERA
  // =====================================

  const startScanner = async () => {
    if (scannerRef.current || processingRef.current) return;

    try {
      setMessage("");
      setMessageType("");

      const scanner = new Html5Qrcode(
        "student-qr-reader"
      );

      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: {
            width: 250,
            height: 250
          },
          aspectRatio: 1
        },
        (decodedText) => {
          submitAttendance(decodedText);
        },
        () => {}
      );

      if (mountedRef.current) {
        setScanning(true);
      }

    } catch (error) {
      console.error("Camera error:", error);

      await stopScanner();

      if (!mountedRef.current) return;

      setMessage(
        "Camera চালু করা যায়নি। Browser camera permission Allow করো।"
      );

      setMessageType("error");
    }
  };

  // =====================================
  // COMPONENT CLEANUP
  // =====================================

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      const scanner = scannerRef.current;

      if (scanner) {
        if (scanner.isScanning) {
          scanner.stop()
            .then(() => scanner.clear())
            .catch(console.error);
        } else {
          scanner.clear().catch(console.error);
        }

        scannerRef.current = null;
      }
    };
  }, []);

  // =====================================
  // UI
  // =====================================

  return (
    <div className="student-qr-page">

      <div className="student-qr-header">

        <div className="student-qr-icon">
          <QrCode size={30} />
        </div>

        <h1>QR Attendance Scanner</h1>

        <p>
          Scan your teacher's QR code to mark your attendance.
        </p>

      </div>

      <div className="student-scanner-card">

        <div className="student-scanner-heading">
          <Camera size={22} />
          <h2>Scan Attendance QR</h2>
        </div>

        <div
          id="student-qr-reader"
          className="student-qr-reader"
        />

        {!scanning && !loading && (
          <div className="student-camera-placeholder">
            <QrCode size={65} />
            <p>Camera is ready to scan</p>
          </div>
        )}

        <div className="student-scanner-actions">

          {!scanning && (
            <button
              className="student-scan-button"
              onClick={startScanner}
              disabled={loading}
            >
              <Camera size={19} />
              Start Camera & Scan
            </button>
          )}

          {scanning && (
            <button
              className="student-stop-button"
              onClick={stopScanner}
            >
              Stop Camera
            </button>
          )}

        </div>

        {loading && (
          <div className="student-loading">
            <RefreshCw
              size={19}
              className="student-spin"
            />
            Submitting Attendance...
          </div>
        )}

        {message && (
          <div
            className={`student-qr-message ${messageType}`}
          >

            {messageType === "success" ? (
              <CheckCircle size={21} />
            ) : (
              <AlertCircle size={21} />
            )}

            <span>{message}</span>

          </div>
        )}

      </div>

      <div className="student-qr-instructions">

        <h3>How to Mark Attendance?</h3>

        <ol>
          <li>Open the Teacher's live QR Attendance screen.</li>
          <li>Click Start Camera & Scan.</li>
          <li>Allow camera permission in your browser.</li>
          <li>Scan the latest QR Code displayed by your teacher.</li>
          <li>Wait for the attendance confirmation message.</li>
        </ol>

        <p>
          Note: Each student can submit attendance only once per session.
        </p>

      </div>

    </div>
  );
}

export default StudentQRScanner;
