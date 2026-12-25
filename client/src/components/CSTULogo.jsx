import React from "react";
import "./CSTULogo.css";

function CSTULogo({ className = "" }) {
  return (
    <img
      src="/cstu-logo.png"
      alt="CSTU Official Logo"
      className={`cstu-logo ${className}`}
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  );
}

export default CSTULogo;