import React from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import GoogleSignInButton, { useAuthConfig } from '../components/GoogleSignInButton';

export default function Register() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const authConfig = useAuthConfig();
  const googleOnly = Boolean(authConfig?.googleSignupRequired && authConfig?.googleEnabled);
  const goHome = (user) =>
    navigate(user.role === 'admin' ? '/admin' : user.role === 'counselor' ? '/counselor' : '/dashboard');

  const onSubmit = async (data) => {
    try {
      const user = await registerUser(data);
      toast.success(`Welcome to CampusBloom, ${user.name.split(' ')[0]}! 🌱`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-lavender-gradient p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="glass-card w-full max-w-md p-8"
      >
        <div className="text-center mb-8">
          <div className="text-5xl mb-2 animate-floaty">🌷</div>
          <h1 className="font-display font-bold text-2xl text-slate-800 dark:text-white">Join CampusBloom</h1>
          <p className="page-subtitle">Start your growth journey today</p>
        </div>

        <GoogleSignInButton onSuccess={goHome} text="signup_with" />

        {googleOnly ? (
          <p className="text-center text-xs text-slate-400 mt-4">
            New accounts are created with Google so your email address is verified.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
              <span className="text-xs text-slate-400">or sign up with email</span>
              <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700" />
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <div>
            <input placeholder="Full name" className="input-field" {...register('name', { required: 'Name is required' })} />
            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
          </div>

          <div>
            <input type="email" placeholder="Email address" className="input-field" {...register('email', { required: 'Email is required' })} />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <input placeholder="University (optional)" className="input-field" {...register('university')} />
          </div>

          <div>
            <input
              type="password"
              placeholder="Password (min 8 characters)"
              className="input-field"
              {...register('password', { required: 'Password is required', minLength: { value: 8, message: 'At least 8 characters' } })}
            />
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-primary mt-2">
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </button>
            </form>
          </>
        )}

        <p className="text-center text-sm text-slate-500 mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-bloom-600 font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
