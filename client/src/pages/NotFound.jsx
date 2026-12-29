
import { Link } from "react-router-dom";
import { Home, ArrowLeft } from "lucide-react";

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center max-w-md">

        <h1 className="text-8xl font-bold text-blue-600">
          404
        </h1>

        <h2 className="text-2xl font-semibold text-gray-800 mt-4">
          Page Not Found
        </h2>

        <p className="text-gray-500 mt-3">
          Sorry! The page you are looking for does not exist
          or may have been moved.
        </p>

        <div className="flex justify-center gap-3 mt-7">

          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 px-5 py-3 rounded-lg border border-gray-300 hover:bg-gray-100 transition"
          >
            <ArrowLeft size={18} />
            Go Back
          </button>

          <Link
            to="/login"
            className="flex items-center gap-2 px-5 py-3 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
          >
            <Home size={18} />
            Home
          </Link>

        </div>
      </div>
    </div>
  );
}

export default NotFound;
