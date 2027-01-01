'use client';

import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { Mail, Lock } from 'lucide-react';
import { toast } from 'sonner';

const LOGIN_URL = "/api/login/";

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false); // New: For submit loading state

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true); // New: Prevent double-submit

    const formData = new FormData(e.target);
    const objectFromForm = Object.fromEntries(formData);
    const jsonData = JSON.stringify(objectFromForm);

    const requestOptions = {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: jsonData
    };

    try {
      const response = await fetch(LOGIN_URL, requestOptions);
      const responseText = await response.text();
      let data = {};
      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error("Login service returned an invalid response.");
        }
      }

      if (response.ok && (data.is_admin || data.user_type === 'gym' || data.gym_access)) { // platform admin, gym owner or gym staff
        // Redirect to dashboard/users for gym, or dashboard for admin
        window.location.href = data.is_admin ? '/dashboard' : '/dashboard/today';
      } else if (response.ok) {
        // Fallback: Not admin or gym, but valid user
        toast.error("Access Denied", {
          description: "Admin or Gym privileges required for this dashboard.",
          style: {
            background: '#dc2626',
            color: 'white',
            border: '1px solid #b91c1c',
          },
        });
      } else {
        // Wrong details, or the right ones before the email is confirmed
        const notConfirmed = data.code === 'email_not_verified';
        toast.error(notConfirmed ? "Confirm your email first" : "Login Failed", {
          duration: notConfirmed ? 10000 : undefined,
          description: (
            <span className="text-white">
              {notConfirmed
                ? "Open the link we emailed you, then sign in here. If it ran out, ask your gym owner or LiftLens support for a new one."
                : response.status === 429 || response.status >= 500
                  ? data.message
                  : "Please enter correct email or password"}
            </span>
          ),
          style: {
            background: '#dc2626',
            color: 'white',
            border: '1px solid #b91c1c',
          },
        });
      }
    } catch (error) {
      console.error('Login error:', error);
      toast.error("Login Error", {
        description: error.message || "Please check your connection and try again.",
        style: {
          background: '#dc2626',
          color: 'white',
          border: '1px solid #b91c1c',
        },
      });
    } finally {
      setIsLoading(false); // New: Reset loading
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-black p-4">
      <Card className="w-full max-w-md bg-[#1c1c1e] border-[#1c1c1e]">
        <CardContent className="p-8">
          <div className="flex justify-center mb-8">
            <img src="/logo.png" alt="LiftLens" className="h-25 w-40" />
          </div>
          <h1 className="text-2xl font-bold text-center mb-6">Welcome Back</h1>
          <p className="text-gray-400 text-center mb-8">Sign in to your Admin Dashboard</p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Email Address</label> {/* Updated: Label for email */}
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="email" // Updated: type="email" for validation
                  name="email" // Critical: Changed from 'username' to 'email' to match backend
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading} // New: Disable during loading
                  className="w-full pl-10 pr-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-orange-500 disabled:opacity-50"
                  placeholder="admin@liftlens.com" // Updated: Email placeholder
                  required // New: HTML validation
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="password"
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading} // New: Disable during loading
                  className="w-full pl-10 pr-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-orange-500 disabled:opacity-50"
                  placeholder="••••••••"
                  required // New: HTML validation
                />
              </div>
            </div>

            <Button 
              type="submit" 
              disabled={isLoading} // New: Disable button during loading
              className="w-full bg-[#dc2626] hover:bg-orange-600 py-3 rounded-lg disabled:opacity-50"
            >
              {isLoading ? 'Signing In...' : 'Sign In'} {/* New: Loading text */}
            </Button>
          </form>
          <p className="text-center text-sm text-gray-400 mt-4">
            Need help? Contact <a href="mailto:support@liftlens.com" className="text-orange-500">support@liftlens.com</a>
          </p>
          <p className="text-center text-xs text-gray-500 mt-8">© 2025 LiftLens. All rights reserved.</p>
        </CardContent>
      </Card>
    </div>
  );
}
