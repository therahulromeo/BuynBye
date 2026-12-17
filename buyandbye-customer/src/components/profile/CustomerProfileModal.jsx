import React, { useState, useEffect } from 'react';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Package,
  Heart,
  Edit2,
  Trash2,
  Save,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Home,
  LogOut,
  LogIn,
  Search,
  KeyRound,
  RefreshCw,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import '../../styles/cart.css';
import { orderService } from '../../services/orderService';
import CuteAIRobot from '../common/CuteAIRobot';

export default function CustomerProfileModal() {
  const {
    customerProfile,
    saveCustomerProfile,
    clearCustomerProfile,
    profileModalOpen,
    setProfileModalOpen,
    orders,
    openOrderHistory,
    wishlist,
    setWishlistOpen,
  } = useStore();

  const { showToast } = useToast();

  const [authMode, setAuthMode] = useState('login'); // 'login' or 'register'

  // Email + OTP Authentication States
  const [loginEmail, setLoginEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [loginEmailError, setLoginEmailError] = useState('');
  const [registerEmailError, setRegisterEmailError] = useState('');
  const [registerPhoneError, setRegisterPhoneError] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  // OTP 3 attempts limit tracking
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [remainingAttempts, setRemainingAttempts] = useState(3);
  const [maxAttemptsReached, setMaxAttemptsReached] = useState(false);

  // Duplicate account check states
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState('');
  const [duplicateDetails, setDuplicateDetails] = useState(null);

  // New user completion flow after OTP verified
  const [isNewUserSetup, setIsNewUserSetup] = useState(false);
  const [verifiedEmail, setVerifiedEmail] = useState('');

  // Resend OTP countdown effect
  React.useEffect(() => {
    let interval = null;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState(() => ({
    name: customerProfile?.name || '',
    phone: customerProfile?.phone || '',
    email: customerProfile?.email || '',
    street: customerProfile?.street || '',
    apartment: customerProfile?.apartment || '',
    city: customerProfile?.city || 'Chennai',
    state: customerProfile?.state || 'Tamil Nadu',
    postal_code: customerProfile?.postal_code || '',
  }));

  // New profile creation form state (Sign up collects only Name and Email ID)
  const [newData, setNewData] = useState({
    name: '',
    email: '',
  });

  if (!profileModalOpen) return null;

  const hasSavedAddress = Boolean(
    customerProfile?.phone &&
      customerProfile?.street &&
      customerProfile?.city &&
      customerProfile?.postal_code
  );

  const resetOtpFlowState = () => {
    setOtpSent(false);
    setOtpCode('');
    setDevOtp('');
    setOtpAttempts(0);
    setRemainingAttempts(3);
    setMaxAttemptsReached(false);
    setIsNewUserSetup(false);
    setDuplicateWarning('');
    setDuplicateDetails(null);
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNewChange = (e) => {
    const { name, value } = e.target;
    setNewData((prev) => ({ ...prev, [name]: value }));
    if (duplicateWarning) {
      setDuplicateWarning('');
      setDuplicateDetails(null);
    }
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    const rawDigits = editData.phone.replace(/\D/g, '').slice(-10);
    const hasAddressInput = Boolean(
      editData.street.trim() || editData.postal_code.trim() || hasSavedAddress
    );

    if (!editData.name.trim() || !editData.email.trim()) {
      showToast('Please fill in your Full Name and Email Address', 'warning');
      return;
    }

    if (rawDigits && rawDigits.length !== 10) {
      showToast('Please enter a valid 10-digit mobile number', 'warning');
      return;
    }

    if (hasAddressInput && (!editData.street.trim() || !editData.city.trim() || !editData.postal_code.trim())) {
      showToast('Please fill in all mandatory address fields', 'warning');
      return;
    }

    const updated = {
      ...customerProfile,
      name: editData.name.trim(),
      phone: rawDigits || '',
      email: editData.email.trim(),
      street: editData.street.trim(),
      apartment: editData.apartment ? editData.apartment.trim() : '',
      city: editData.street.trim() ? editData.city.trim() : (customerProfile?.city || ''),
      state: editData.street.trim() ? editData.state.trim() : (customerProfile?.state || ''),
      postal_code: editData.postal_code.trim(),
      updatedAt: new Date().toISOString(),
    };

    saveCustomerProfile(updated);
    setIsEditing(false);
    showToast('Customer profile updated successfully!', 'success');
  };

  // Send OTP to Email (shared by Sign In and Sign Up)
  const handleSendOtp = async (e, overrideEmail = null) => {
    if (e) e.preventDefault();
    const fallbackEmail = authMode === 'register' ? newData.email : loginEmail;
    const targetEmail = (overrideEmail || fallbackEmail || '').trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!targetEmail || !emailRegex.test(targetEmail)) {
      showToast('Please enter a valid email address (e.g. name@example.com)', 'warning');
      return;
    }

    setSendingOtp(true);
    setLoginEmailError('');
    setOtpAttempts(0);
    setRemainingAttempts(3);
    setMaxAttemptsReached(false);
    setOtpCode('');
    try {
      // When logging in, ensure the email is already registered
      if (authMode === 'login' && !overrideEmail) {
        const dupRes = await orderService.checkDuplicateAccount(targetEmail, '');
        if (!dupRes?.data?.alreadyRegistered) {
          showToast('Email not registered with any accounts', 'warning');
          setNewData((prev) => ({ ...prev, email: targetEmail }));
          setAuthMode('register');
          resetOtpFlowState();
          return;
        }
      }

      const res = await orderService.sendEmailOtp(targetEmail);
      if (res?.success && res.data?.success) {
        if (authMode === 'login' || overrideEmail) {
          setLoginEmail(targetEmail);
        }
        setOtpSent(true);
        if (res.data.devOtp) {
          setDevOtp(res.data.devOtp);
        }
        setResendTimer(60);
        showToast(`Verification code sent to ${targetEmail}! Please check your email inbox.`, 'success');
      } else {
        showToast(res?.error || res?.data?.message || 'Failed to send OTP code. Please try again.', 'error');
      }
    } catch (err) {
      console.warn(err);
      showToast('Failed to connect to authentication server.', 'error');
    } finally {
      setSendingOtp(false);
    }
  };

  // Retrieve existing account via Email OTP
  const handleRetrieveAccount = async () => {
    const targetEmail = (duplicateDetails?.email || newData.email || loginEmail || '').trim().toLowerCase();
    if (!targetEmail) {
      showToast('Please provide your email address to retrieve your account.', 'warning');
      return;
    }

    setLoginEmail(targetEmail);
    setAuthMode('login');
    resetOtpFlowState();

    await handleSendOtp(null, targetEmail);
  };

  // Handle Sign Up Submit: Duplicate Check followed by Email OTP Verification
  const handleCreateAccountSubmit = async (e) => {
    e.preventDefault();
    const cleanName = (newData.name || '').trim();
    const cleanEmail = (newData.email || '').trim().toLowerCase();
    const cleanPhone = (newData.phone || '').replace(/\D/g, '').slice(-10);

    if (!cleanName || !cleanEmail || !cleanPhone) {
      showToast('Please enter your Full Name, Email ID, and Phone Number', 'warning');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      showToast('Please enter a valid email address (e.g. name@example.com)', 'warning');
      return;
    }

    if (cleanPhone.length !== 10) {
      showToast('Please enter a valid 10-digit phone number', 'warning');
      return;
    }

    setCheckingDuplicate(true);
    setRegisterEmailError('');
    setRegisterPhoneError('');
    setDuplicateWarning('');
    try {
      // 1. Check whether Email ID or Phone Number is already present in Database
      const dupRes = await orderService.checkDuplicateAccount(cleanEmail, cleanPhone);

      if (dupRes?.success && dupRes.data?.alreadyRegistered) {
        if (dupRes.data.matchedBy === 'phone') {
          setRegisterPhoneError('This Phone number is already registered with another account');
        } else {
          setRegisterEmailError('This Mail id is already registered with another account');
        }
        setDuplicateDetails({
          email: dupRes.data.registeredEmail || cleanEmail,
          phone: dupRes.data.registeredPhone || cleanPhone,
          matchedBy: dupRes.data.matchedBy,
        });
        return;
      }

      // 2. Not present: proceed with Email OTP Verification
      setDuplicateWarning('');
      setDuplicateDetails(null);
      await handleSendOtp(null, cleanEmail);
    } catch (err) {
      console.warn(err);
      showToast('Failed to verify account uniqueness. Please try again.', 'error');
    } finally {
      setCheckingDuplicate(false);
    }
  };

  // Verify OTP & Sign In / Complete Sign Up (Max 3 attempts eligible)
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    if (maxAttemptsReached) {
      showToast('Maximum of 3 attempts exceeded. Please request a new verification code.', 'error');
      return;
    }

    const cleanOtp = otpCode.trim();
    if (!cleanOtp) {
      showToast('Please enter the 6-digit verification code sent to your email', 'warning');
      return;
    }

    setVerifyingOtp(true);
    try {
      const targetEmail = (authMode === 'register' ? newData.email : loginEmail).trim().toLowerCase();
      const res = await orderService.verifyEmailOtp(targetEmail, cleanOtp);

      if (res?.success && res.data?.success) {
        // OTP matches: allow the user to enter!
        if (authMode === 'register') {
          if (!res.data.isNewUser && res.data.customer) {
            await saveCustomerProfile(res.data.customer);
            showToast(`Welcome back, ${res.data.customer.name}! Signed in successfully.`, 'success');
          } else {
            const created = {
              name: newData.name.trim(),
              phone: (newData.phone || '').replace(/\D/g, '').slice(-10),
              email: targetEmail,
              street: '',
              apartment: '',
              city: '',
              state: '',
              postal_code: '',
              country: 'India',
              whatsappUpdates: true,
              createdAt: new Date().toISOString(),
            };
            await saveCustomerProfile(created);
            showToast(`Welcome to BUY & BYE, ${created.name}! Your account has been created.`, 'success');
          }
          setNewData({ name: '', email: '', phone: '' });
          setLoginEmail('');
          resetOtpFlowState();
        } else if (!res.data.isNewUser && res.data.customer) {
          // Existing customer profile found
          await saveCustomerProfile(res.data.customer);
          showToast(`Welcome back, ${res.data.customer.name}! Signed in successfully.`, 'success');
          setLoginEmail('');
          resetOtpFlowState();
        } else {
          // Brand new user verified via Sign In! Move to name completion
          setVerifiedEmail(targetEmail);
          setNewData((prev) => ({
            ...prev,
            email: targetEmail,
          }));
          setIsNewUserSetup(true);
          setOtpAttempts(0);
          setRemainingAttempts(3);
          setMaxAttemptsReached(false);
          setDuplicateWarning('');
          showToast('Email verified successfully! Please enter your name to complete your profile.', 'success');
        }
      } else {
        // OTP does not match: do NOT allow the user to enter!
        const nextAttempts = otpAttempts + 1;
        setOtpAttempts(nextAttempts);

        const serverRemaining = res?.data?.remainingAttempts !== undefined
          ? res.data.remainingAttempts
          : (3 - nextAttempts);
        const effectiveRemaining = Math.max(0, serverRemaining);
        setRemainingAttempts(effectiveRemaining);

        if (res?.data?.maxAttemptsReached || effectiveRemaining <= 0 || nextAttempts >= 3) {
          setMaxAttemptsReached(true);
          showToast('Maximum of 3 attempts exceeded. Please request a new verification code.', 'error');
        } else {
          showToast(
            `Invalid verification code. You have ${effectiveRemaining} attempt${effectiveRemaining === 1 ? '' : 's'} remaining.`,
            'error'
          );
        }
      }
    } catch (err) {
      console.warn(err);
      showToast('Error verifying OTP code. Please try again.', 'error');
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Complete profile for new verified email customer (Name only; remaining fields collected at checkout)
  const handleCompleteNewProfile = async (e) => {
    e.preventDefault();
    if (!newData.name.trim()) {
      showToast('Please enter your Full Name', 'warning');
      return;
    }

    const created = {
      name: newData.name.trim(),
      phone: '',
      email: verifiedEmail || loginEmail.trim().toLowerCase(),
      street: '',
      apartment: '',
      city: '',
      state: '',
      postal_code: '',
      country: 'India',
      whatsappUpdates: true,
      createdAt: new Date().toISOString(),
    };

    await saveCustomerProfile(created);
    showToast(`Welcome to BUY & BYE, ${created.name}! Your account profile is created.`, 'success');
    setNewData({ name: '', email: '' });
    setLoginEmail('');
    resetOtpFlowState();
  };

  const handleChangeEmail = () => {
    setOtpSent(false);
    setOtpCode('');
    setDevOtp('');
    setIsNewUserSetup(false);
    setOtpAttempts(0);
    setRemainingAttempts(3);
    setMaxAttemptsReached(false);
  };

  const handleClearProfile = () => {
    if (window.confirm('Are you sure you want to sign out of your account? Your order history will be hidden until you sign in again.')) {
      clearCustomerProfile();
      setIsEditing(false);
      setLoginEmail('');
      setNewData({ name: '', email: '' });
      resetOtpFlowState();
      showToast('Signed out of account successfully.', 'info');
    }
  };

  // Get customer initials for avatar
  const getInitials = (fullName) => {
    if (!fullName) return 'BB';
    const parts = fullName.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return fullName.slice(0, 2).toUpperCase();
  };

  return (
    <div style={{ minHeight: '80vh', background: '#F8FAFC', padding: 'clamp(0.75rem, 3vw, 2rem) clamp(0.75rem, 3vw, 1.5rem)' }}>
      <div
        style={{
          maxWidth: '760px',
          width: '100%',
          margin: '0 auto',
          background: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid var(--border-light)',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {/* Page Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'var(--primary-50)',
                color: 'var(--primary-600)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <User size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--dark-900)' }}>
                Customer Account Profile
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--dark-500)' }}>
                Stored Account Details &amp; Fast Checkout
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div title="Buy & Bye Assistant" style={{ opacity: 0.75, display: 'flex', alignItems: 'center' }}>
              <CuteAIRobot size={34} variant="wave" />
            </div>
            <button
              className="drawer-close-btn"
              onClick={() => setProfileModalOpen(false)}
              title="Close Profile"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="modal-body" style={{ padding: 'clamp(1rem, 3vw, 1.5rem)' }}>
          {customerProfile ? (
            /* ACTIVE PROFILE VIEW */
            <div>
              {/* Profile Top Hero Card */}
              <div
                style={{
                  background: 'linear-gradient(135deg, #0A192F 0%, #1E3A8A 100%)',
                  borderRadius: '16px',
                  padding: '1.5rem',
                  color: '#FFFFFF',
                  marginBottom: '1.25rem',
                  boxShadow: '0 8px 24px -4px rgba(10, 25, 47, 0.25)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div
                    style={{
                      width: '60px',
                      height: '60px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, var(--yellow-400) 0%, var(--yellow-500) 100%)',
                      color: 'var(--dark-950)',
                      fontWeight: 900,
                      fontSize: '1.35rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '3px solid rgba(255, 255, 255, 0.3)',
                      flexShrink: 0,
                    }}
                  >
                    {getInitials(customerProfile.name)}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 900, fontSize: '1.25rem', color: '#FFFFFF', lineHeight: 1.2 }}>
                      {customerProfile.name}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          background: 'rgba(16, 185, 129, 0.2)',
                          color: '#A7F3D0',
                          border: '1px solid rgba(16, 185, 129, 0.4)',
                          borderRadius: '12px',
                          padding: '2px 8px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <ShieldCheck size={12} /> Verified Account
                      </span>
                      <span style={{ fontSize: '0.75rem', color: '#93C5FD' }}>
                        1-Click Checkout Enabled
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick Account Metrics */}
                <div
                  className="profile-form-grid-2"
                  style={{
                    gap: '0.75rem',
                    marginTop: '1.25rem',
                    paddingTop: '1rem',
                    borderTop: '1px solid rgba(255, 255, 255, 0.15)',
                  }}
                >
                  <button
                    onClick={() => {
                      setProfileModalOpen(false);
                      openOrderHistory();
                    }}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.18)',
                      borderRadius: '10px',
                      padding: '8px 12px',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#93C5FD', textTransform: 'uppercase', fontWeight: 700 }}>
                        Orders Placed
                      </div>
                      <div style={{ fontWeight: 900, fontSize: '1.1rem' }}>
                        {orders?.length || 0}
                      </div>
                    </div>
                    <Package size={18} color="var(--yellow-400)" />
                  </button>

                  <button
                    onClick={() => {
                      setProfileModalOpen(false);
                      setWishlistOpen(true);
                    }}
                    style={{
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: '1px solid rgba(255, 255, 255, 0.18)',
                      borderRadius: '10px',
                      padding: '8px 12px',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#93C5FD', textTransform: 'uppercase', fontWeight: 700 }}>
                        Saved Wishlist
                      </div>
                      <div style={{ fontWeight: 900, fontSize: '1.1rem' }}>
                        {wishlist?.length || 0}
                      </div>
                    </div>
                    <Heart size={18} color="#F43F5E" />
                  </button>
                </div>
              </div>

              {/* Edit Mode Toggle or Details View */}
              {isEditing ? (
                /* INLINE EDIT PROFILE FORM */
                <form onSubmit={handleSaveEdit} className="animate-fade-in">
                  <div
                    style={{
                      background: 'var(--bg-subtle)',
                      border: '1.5px solid var(--border-light)',
                      borderRadius: '12px',
                      padding: '1.25rem',
                      marginBottom: '1rem',
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--dark-900)', marginBottom: '1rem' }}>
                      Edit Customer Information &amp; Address
                    </div>

                    <div className="profile-form-grid-2" style={{ marginBottom: '0.85rem' }}>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>Full Name *</label>
                        <input
                          type="text"
                          name="name"
                          required
                          value={editData.name}
                          onChange={handleEditChange}
                          className="form-input"
                          style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem' }}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>
                          Mobile (10 digits) {hasSavedAddress ? '*' : '(Optional)'}
                        </label>
                        <input
                          type="tel"
                          name="phone"
                          required={hasSavedAddress}
                          maxLength="10"
                          value={editData.phone}
                          onChange={handleEditChange}
                          className="form-input"
                          style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem' }}
                        />
                      </div>
                    </div>

                    <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                      <label className="form-label" style={{ fontSize: '0.8rem' }}>Email Address *</label>
                      <input
                        type="email"
                        name="email"
                        required
                        value={editData.email}
                        onChange={handleEditChange}
                        className="form-input"
                        style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem' }}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                      <label className="form-label" style={{ fontSize: '0.8rem' }}>
                        Street Address / Flat No. {hasSavedAddress ? '*' : '(Optional)'}
                      </label>
                      <input
                        type="text"
                        name="street"
                        required={hasSavedAddress}
                        value={editData.street}
                        onChange={handleEditChange}
                        className="form-input"
                        style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem' }}
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                      <label className="form-label" style={{ fontSize: '0.8rem' }}>Apartment, Landmark (Optional)</label>
                      <input
                        type="text"
                        name="apartment"
                        value={editData.apartment}
                        onChange={handleEditChange}
                        className="form-input"
                        style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem' }}
                      />
                    </div>

                    <div className="profile-form-grid-3">
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>
                          City {hasSavedAddress ? '*' : '(Optional)'}
                        </label>
                        <input
                          type="text"
                          name="city"
                          required={hasSavedAddress}
                          value={editData.city}
                          onChange={handleEditChange}
                          className="form-input"
                          style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem' }}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>
                          State {hasSavedAddress ? '*' : '(Optional)'}
                        </label>
                        <input
                          type="text"
                          name="state"
                          required={hasSavedAddress}
                          value={editData.state}
                          onChange={handleEditChange}
                          className="form-input"
                          style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem' }}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>
                          PIN Code {hasSavedAddress ? '*' : '(Optional)'}
                        </label>
                        <input
                          type="text"
                          name="postal_code"
                          required={hasSavedAddress}
                          maxLength="6"
                          value={editData.postal_code}
                          onChange={handleEditChange}
                          className="form-input"
                          style={{ padding: '0.55rem 0.75rem', fontSize: '0.85rem' }}
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setIsEditing(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Save size={15} /> Save Changes
                    </button>
                  </div>
                </form>
              ) : (
                /* READ-ONLY SAVED DETAILS */
                <div>
                  {/* Account Credentials (Email & Phone from Sign Up) */}
                  <div
                    style={{
                      border: '1.5px solid var(--primary-200)',
                      borderRadius: '12px',
                      padding: '1.25rem',
                      background: 'var(--primary-50)',
                      marginBottom: '1rem',
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--primary-900)', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
                      Account Credentials
                    </div>
                    <div className="profile-form-grid-2" style={{ gap: '1rem', fontSize: '0.875rem' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ color: 'var(--dark-500)', fontSize: '0.75rem', fontWeight: 600 }}>Registered Email ID</div>
                        <div style={{ fontWeight: 800, color: 'var(--dark-900)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px', overflowWrap: 'anywhere' }}>
                          <Mail size={14} color="var(--primary-600)" style={{ flexShrink: 0 }} /> {customerProfile.email || '—'}
                        </div>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ color: 'var(--dark-500)', fontSize: '0.75rem', fontWeight: 600 }}>Registered Phone Number</div>
                        <div style={{ fontWeight: 800, color: 'var(--primary-700)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Phone size={14} color="var(--primary-600)" style={{ flexShrink: 0 }} /> {customerProfile.phone ? `+91 ${customerProfile.phone}` : '—'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div
                    style={{
                      border: '1.5px solid var(--border-light)',
                      borderRadius: '12px',
                      padding: '1.25rem',
                      background: '#FFFFFF',
                      marginBottom: '1rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--dark-800)', textTransform: 'uppercase' }}>
                        Contact Information
                      </div>
                      <button
                        onClick={() => {
                          setEditData({
                            name: customerProfile.name || '',
                            phone: customerProfile.phone || '',
                            email: customerProfile.email || '',
                            street: customerProfile.street || '',
                            apartment: customerProfile.apartment || '',
                            city: customerProfile.city || 'Chennai',
                            state: customerProfile.state || 'Tamil Nadu',
                            postal_code: customerProfile.postal_code || '',
                          });
                          setIsEditing(true);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: 'var(--primary-600)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                        }}
                      >
                        <Edit2 size={13} /> Edit Profile
                      </button>
                    </div>

                    <div className="profile-form-grid-2" style={{ gap: '1rem', fontSize: '0.875rem' }}>
                      <div>
                        <div style={{ color: 'var(--dark-500)', fontSize: '0.75rem', fontWeight: 600 }}>Mobile Number (SMS Tracking)</div>
                        <div style={{ fontWeight: customerProfile.phone ? 800 : 600, color: customerProfile.phone ? 'var(--primary-700)' : 'var(--dark-400)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <Phone size={14} /> {customerProfile.phone ? `+91 ${customerProfile.phone}` : 'Collected at checkout'}
                        </div>
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <div style={{ color: 'var(--dark-500)', fontSize: '0.75rem', fontWeight: 600 }}>Email Address</div>
                        <div style={{ fontWeight: 700, color: 'var(--dark-800)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px', overflowWrap: 'anywhere' }}>
                          <Mail size={14} style={{ flexShrink: 0 }} /> {customerProfile.email}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Saved Default Delivery Address */}
                  <div
                    style={{
                      border: '1.5px solid var(--border-light)',
                      borderRadius: '12px',
                      padding: '1.25rem',
                      background: '#FFFFFF',
                      marginBottom: '1.25rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--dark-800)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Home size={16} color="var(--primary-600)" /> Saved Account Address
                      </div>
                      {hasSavedAddress && (
                        <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                          Default for Orders
                        </span>
                      )}
                    </div>

                    {hasSavedAddress ? (
                      <div style={{ fontSize: '0.875rem', color: 'var(--dark-800)', lineHeight: '1.5' }}>
                        <div style={{ fontWeight: 800, color: 'var(--dark-900)' }}>{customerProfile.name}</div>
                        <div>
                          {customerProfile.street}
                          {customerProfile.apartment ? `, ${customerProfile.apartment}` : ''}
                        </div>
                        <div>
                          {customerProfile.city}, {customerProfile.state} - {customerProfile.postal_code}
                        </div>
                        <div style={{ color: 'var(--dark-500)', fontSize: '0.75rem', marginTop: '4px' }}>
                          Country: India
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.85rem', color: 'var(--dark-500)', lineHeight: '1.5' }}>
                        No delivery address saved yet. Your mobile number and shipping address will be collected when you start ordering a product.
                      </div>
                    )}
                  </div>

                  {/* Bottom Action Row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-light)' }}>
                    <button
                      onClick={handleClearProfile}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: '#EF4444',
                        background: 'rgba(239, 68, 68, 0.08)',
                        border: '1px solid rgba(239, 68, 68, 0.25)',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                      title="Log out of your customer account"
                    >
                      <LogOut size={14} /> Log Out of Account
                    </button>

                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => setProfileModalOpen(false)}
                      style={{ fontWeight: 700 }}
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* NO PROFILE SAVED (EMAIL + OTP VERIFICATION & ONBOARDING) */
            isNewUserSetup ? (
              /* NEW USER PROFILE SETUP AFTER OTP VERIFICATION (NAME ONLY) */
              <div className="animate-fade-in">
                <div
                  style={{
                    background: 'linear-gradient(135deg, #ECFDF5 0%, #EFF6FF 100%)',
                    border: '1.5px solid #A7F3D0',
                    borderRadius: '14px',
                    padding: '1.25rem',
                    marginBottom: '1.25rem',
                    display: 'flex',
                    gap: '0.85rem',
                    alignItems: 'center',
                  }}
                >
                  <CheckCircle2 size={28} color="#059669" style={{ flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#065F46' }}>
                      Email Verified: {verifiedEmail || loginEmail}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#047857' }}>
                      Welcome to BUY &amp; BYE! Please enter your full name to finish creating your account.
                    </div>
                  </div>
                </div>

                <form onSubmit={handleCompleteNewProfile}>
                  <div
                    style={{
                      border: '1.5px solid var(--border-light)',
                      borderRadius: '12px',
                      padding: '1.25rem',
                      background: '#FFFFFF',
                      marginBottom: '1rem',
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--dark-900)', marginBottom: '0.85rem' }}>
                      Account Details
                    </div>

                    <div className="form-group">
                      <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                        Full Name *
                      </label>
                      <input
                        type="text"
                        name="name"
                        required
                        autoFocus
                        placeholder="e.g. Rahul Sharma"
                        value={newData.name}
                        onChange={handleNewChange}
                        className="form-input"
                        style={{ padding: '0.65rem 0.85rem', fontSize: '0.9rem' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={handleChangeEmail}
                    >
                      Back to Log In
                    </button>
                    <button
                      type="submit"
                      className="btn btn-yellow btn-sm"
                      style={{ fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <CheckCircle2 size={16} /> Complete &amp; Save Profile
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              /* UNAUTHENTICATED: SIGN IN OR CREATE ACCOUNT */
              <div className="animate-fade-in">
                {/* Auth Mode Tabs Switcher */}
                <div
                  style={{
                    display: 'flex',
                    gap: '6px',
                    background: '#F1F5F9',
                    padding: '4px',
                    borderRadius: '12px',
                    marginBottom: '1.25rem',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      resetOtpFlowState();
                    }}
                    style={{
                      flex: 1,
                      padding: '0.65rem 1rem',
                      borderRadius: '8px',
                      border: 'none',
                      fontWeight: 800,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                      background: authMode === 'login' ? '#FFFFFF' : 'transparent',
                      color: authMode === 'login' ? 'var(--dark-900)' : 'var(--dark-500)',
                      boxShadow: authMode === 'login' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    <LogIn size={16} /> Log In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      resetOtpFlowState();
                    }}
                    style={{
                      flex: 1,
                      padding: '0.65rem 1rem',
                      borderRadius: '8px',
                      border: 'none',
                      fontWeight: 800,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                      background: authMode === 'register' ? '#FFFFFF' : 'transparent',
                      color: authMode === 'register' ? 'var(--dark-900)' : 'var(--dark-500)',
                      boxShadow: authMode === 'register' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    <User size={16} /> Create Account
                  </button>
                </div>

                {authMode === 'register' ? (
                  /* ======================================================== */
                  /* CREATE ACCOUNT VIEW (NAME + EMAIL ID + OTP VERIFICATION) */
                  /* ======================================================== */
                  <div>
                    <div
                      style={{
                        background: 'linear-gradient(135deg, #ECFDF5 0%, #EFF6FF 100%)',
                        border: '1.5px solid #A7F3D0',
                        borderRadius: '14px',
                        padding: '1.25rem',
                        marginBottom: '1.25rem',
                        display: 'flex',
                        gap: '0.85rem',
                        alignItems: 'flex-start',
                      }}
                    >
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '10px',
                          background: '#D1FAE5',
                          color: '#047857',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <User size={22} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#065F46', marginBottom: '2px' }}>
                          Create Your Account
                        </div>
                        <div style={{ fontSize: '0.825rem', color: 'var(--dark-600)', lineHeight: '1.4' }}>
                          Sign up with just your <strong>Name</strong> and <strong>Email ID</strong> via OTP verification. Delivery details will be collected when you order.
                        </div>
                      </div>
                    </div>

                    {!otpSent ? (
                      <>
                        {/* DUPLICATE WARNING MESSAGE & RETRIEVE ACCOUNT BUTTON */}
                        {duplicateWarning && (
                          <div
                            style={{
                              background: '#FEF2F2',
                              border: '1.5px solid #F87171',
                              borderRadius: '12px',
                              padding: '1.25rem',
                              marginBottom: '1.25rem',
                              textAlign: 'center',
                              animation: 'fadeIn 0.25s ease',
                            }}
                          >
                            <div
                              style={{
                                color: '#DC2626',
                                fontWeight: 800,
                                fontSize: '0.98rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                marginBottom: '0.4rem',
                              }}
                            >
                              <AlertTriangle size={20} color="#DC2626" />
                              <span> Email already registered with another account </span>
                            </div>
                            <div style={{ fontSize: '0.85rem', color: '#7F1D1D', marginBottom: '1rem', lineHeight: '1.4' }}>
                              An existing account was found matching your email ID (<strong>{duplicateDetails?.email || duplicateDetails?.phone}</strong>). You cannot create a new account with these credentials.
                            </div>
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={handleRetrieveAccount}
                              disabled={sendingOtp}
                              style={{
                                fontWeight: 800,
                                padding: '0.65rem 1.4rem',
                                fontSize: '0.92rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: '0 4px 14px rgba(30, 58, 138, 0.25)',
                              }}
                            >
                              {sendingOtp ? (
                                <>
                                  <RefreshCw size={17} className="animate-spin" /> Sending OTP...
                                </>
                              ) : (
                                <>
                                  <KeyRound size={17} /> Retrieve your Account?
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        <form onSubmit={handleCreateAccountSubmit}>
                          <div
                            style={{
                              border: '1.5px solid var(--border-light)',
                              borderRadius: '12px',
                              padding: '1.25rem',
                              background: '#FFFFFF',
                              marginBottom: '1rem',
                            }}
                          >
                            <div className="form-group" style={{ marginBottom: '0.95rem' }}>
                              <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                                Full Name *
                              </label>
                              <input
                                type="text"
                                name="name"
                                required
                                autoFocus
                                placeholder="e.g. Rahul Sharma"
                                value={newData.name}
                                onChange={handleNewChange}
                                className="form-input"
                                style={{ padding: '0.65rem 0.85rem', fontSize: '0.9rem' }}
                              />
                            </div>

                            <div className="form-group">
                              <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                                Email ID *
                              </label>
                              <input
                                type="email"
                                name="email"
                                required
                                placeholder="e.g. rahul@example.com"
                                value={newData.email}
                                onChange={(e) => {
                                  handleNewChange(e);
                                  if (registerEmailError) setRegisterEmailError('');
                                }}
                                className="form-input"
                                style={{ padding: '0.65rem 0.85rem', fontSize: '0.9rem' }}
                              />
                              {registerEmailError && (
                                <div style={{ marginTop: '6px', fontSize: '0.8rem', fontWeight: 600, color: '#DC2626' }}>
                                  {registerEmailError}
                                </div>
                              )}
                            </div>

                            <div className="form-group" style={{ marginTop: '0.85rem' }}>
                              <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <Phone size={14} color="var(--primary-600)" /> Phone Number *
                              </label>
                              <input
                                type="tel"
                                name="phone"
                                required
                                maxLength={15}
                                placeholder="e.g. 9876543210"
                                value={newData.phone || ''}
                                onChange={(e) => {
                                  handleNewChange(e);
                                  if (registerPhoneError) setRegisterPhoneError('');
                                }}
                                className="form-input"
                                style={{ padding: '0.65rem 0.85rem', fontSize: '0.9rem' }}
                              />
                              {registerPhoneError && (
                                <div style={{ marginTop: '6px', fontSize: '0.8rem', fontWeight: 600, color: '#DC2626' }}>
                                  {registerPhoneError}
                                </div>
                              )}
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={checkingDuplicate || sendingOtp}
                            className="btn btn-yellow"
                            style={{
                              width: '100%',
                              fontWeight: 800,
                              padding: '0.8rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '8px',
                              fontSize: '0.95rem',
                              marginBottom: '1rem',
                            }}
                          >
                            {checkingDuplicate || sendingOtp ? (
                              <>
                                <RefreshCw size={17} className="animate-spin" />{' '}
                                {checkingDuplicate ? 'Verifying Account Uniqueness...' : 'Sending Verification Code...'}
                              </>
                            ) : (
                              <>
                                <KeyRound size={17} /> Send Verification Code (OTP) <ArrowRight size={17} />
                              </>
                            )}
                          </button>

                          <div style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--dark-600)' }}>
                            Already have an account?{' '}
                            <button
                              type="button"
                              onClick={() => {
                                setAuthMode('login');
                                resetOtpFlowState();
                              }}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--primary-600)',
                                fontWeight: 800,
                                cursor: 'pointer',
                                textDecoration: 'underline',
                              }}
                            >
                              Log In with OTP
                            </button>
                          </div>
                        </form>
                      </>
                    ) : (
                      <OtpVerificationStep
                        targetEmail={newData.email.trim().toLowerCase()}
                        otpCode={otpCode}
                        setOtpCode={setOtpCode}
                        devOtp={devOtp}
                        maxAttemptsReached={maxAttemptsReached}
                        remainingAttempts={remainingAttempts}
                        sendingOtp={sendingOtp}
                        verifyingOtp={verifyingOtp}
                        resendTimer={resendTimer}
                        submitLabel="Verify OTP & Create Account"
                        onSubmit={handleVerifyOtp}
                        onResend={(e) => handleSendOtp(e, newData.email)}
                        onChangeEmail={handleChangeEmail}
                      />
                    )}
                  </div>
                ) : (
                  /* ======================================================== */
                  /* SIGN IN VIEW (WITH EMAIL OTP & 3-ATTEMPT LIMIT)          */
                  /* ======================================================== */
                  <div>
                    <div
                      style={{
                        background: 'linear-gradient(135deg, #EFF6FF 0%, #FEFCE8 100%)',
                        border: '1.5px solid #BFDBFE',
                        borderRadius: '14px',
                        padding: '1.25rem',
                        marginBottom: '1.25rem',
                        display: 'flex',
                        gap: '0.85rem',
                        alignItems: 'flex-start',
                      }}
                    >
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: '10px',
                          background: '#DBEAFE',
                          color: '#1D4ED8',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Mail size={22} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#1E3A8A', marginBottom: '2px' }}>
                          Sign In with Email OTP
                        </div>
                        <div style={{ fontSize: '0.825rem', color: 'var(--dark-600)', lineHeight: '1.4' }}>
                          Enter your <strong>Email ID</strong> to receive a one-time verification code (OTP). No passwords needed!
                        </div>
                      </div>
                    </div>

                    {!otpSent ? (
                      /* STEP 1: ENTER EMAIL */
                      <form onSubmit={handleSendOtp}>
                        <div
                          style={{
                            border: '1.5px solid var(--border-light)',
                            borderRadius: '12px',
                            padding: '1.5rem',
                            background: '#FFFFFF',
                            marginBottom: '1rem',
                          }}
                        >
                          <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                            <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <Mail size={16} color="var(--primary-600)" /> Email ID *
                            </label>
                            <input
                              type="email"
                              required
                              autoFocus
                              placeholder="e.g. rahul@example.com or your.name@gmail.com"
                              value={loginEmail}
                              onChange={(e) => {
                                setLoginEmail(e.target.value);
                                if (loginEmailError) setLoginEmailError('');
                              }}
                              className="form-input"
                              style={{ padding: '0.75rem 0.95rem', fontSize: '0.95rem' }}
                            />
                            {loginEmailError && (
                              <div
                                style={{
                                  marginTop: '6px',
                                  fontSize: '0.8rem',
                                  fontWeight: 600,
                                  color: '#DC2626',
                                }}
                              >
                                {loginEmailError}
                              </div>
                            )}
                          </div>

                          <button
                            type="submit"
                            disabled={sendingOtp || !loginEmail.trim()}
                            className="btn btn-yellow"
                            style={{
                              width: '100%',
                              fontWeight: 800,
                              padding: '0.8rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '8px',
                              fontSize: '0.95rem',
                              marginBottom: '1rem',
                            }}
                          >
                            {sendingOtp ? (
                              <>
                                <RefreshCw size={17} className="animate-spin" /> Sending Verification Code...
                              </>
                            ) : (
                              <>
                                <KeyRound size={17} /> Send Verification Code (OTP) <ArrowRight size={17} />
                              </>
                            )}
                          </button>

                          <div style={{ textAlign: 'center', fontSize: '0.85rem', color: 'var(--dark-600)' }}>
                            New customer?{' '}
                            <button
                              type="button"
                              onClick={() => {
                                setAuthMode('register');
                                resetOtpFlowState();
                              }}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--primary-600)',
                                fontWeight: 800,
                                cursor: 'pointer',
                                textDecoration: 'underline',
                              }}
                            >
                              Create an Account
                            </button>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <OtpVerificationStep
                        targetEmail={loginEmail}
                        otpCode={otpCode}
                        setOtpCode={setOtpCode}
                        devOtp={devOtp}
                        maxAttemptsReached={maxAttemptsReached}
                        remainingAttempts={remainingAttempts}
                        sendingOtp={sendingOtp}
                        verifyingOtp={verifyingOtp}
                        resendTimer={resendTimer}
                        submitLabel="Verify OTP & Enter Account"
                        onSubmit={handleVerifyOtp}
                        onResend={(e) => handleSendOtp(e, loginEmail)}
                        onChangeEmail={handleChangeEmail}
                      />
                    )}
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Shared Email OTP verification step (used for both Sign In and Create Account).
 */
function OtpVerificationStep({
  targetEmail,
  otpCode,
  setOtpCode,
  devOtp,
  maxAttemptsReached,
  remainingAttempts,
  sendingOtp,
  verifyingOtp,
  resendTimer,
  submitLabel,
  onSubmit,
  onResend,
  onChangeEmail,
}) {
  return (
    <form onSubmit={onSubmit}>
      <div
        style={{
          border: '1.5px solid var(--border-light)',
          borderRadius: '12px',
          padding: '1.5rem',
          background: '#FFFFFF',
          marginBottom: '1rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.8rem', color: 'var(--dark-500)' }}>
              Verification code sent to:
            </div>
            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--dark-900)', overflowWrap: 'anywhere' }}>
              {targetEmail}
            </div>
          </div>
          <button
            type="button"
            onClick={onChangeEmail}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--primary-600)',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              textDecoration: 'underline',
            }}
          >
            Change Email
          </button>
        </div>

        {/* 3 Attempts Eligibility Tracker */}
        {maxAttemptsReached ? (
          <div
            style={{
              background: '#FEF2F2',
              border: '1.5px solid #EF4444',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              marginBottom: '1rem',
              color: '#991B1B',
              fontSize: '0.85rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertTriangle size={18} color="#DC2626" style={{ flexShrink: 0 }} />
            <span>Maximum of 3 attempts exceeded. Please request a new verification code.</span>
          </div>
        ) : (
          <div
            style={{
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '8px',
              padding: '0.55rem 0.85rem',
              marginBottom: '0.85rem',
              fontSize: '0.825rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '6px',
            }}
          >
            <span style={{ color: 'var(--dark-600)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldCheck size={15} color="#2563EB" /> Maximum of 3 attempts eligible
            </span>
            <span
              style={{
                fontWeight: 800,
                fontSize: '0.78rem',
                color: remainingAttempts <= 1 ? '#DC2626' : '#1E40AF',
                background: remainingAttempts <= 1 ? '#FEE2E2' : '#DBEAFE',
                padding: '2px 8px',
                borderRadius: '12px',
              }}
            >
              {remainingAttempts} {remainingAttempts === 1 ? 'attempt' : 'attempts'} remaining
            </span>
          </div>
        )}

        <div
          style={{
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            borderRadius: '8px',
            padding: '0.65rem 0.85rem',
            marginBottom: '0.85rem',
            fontSize: '0.825rem',
            color: '#1E40AF',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Mail size={16} color="#2563EB" style={{ flexShrink: 0 }} />
          <span>A 6-digit code has been sent to your email. Check your inbox or spam folder!</span>
        </div>

        {devOtp && (
          <div
            onClick={() => !maxAttemptsReached && setOtpCode(devOtp)}
            style={{
              background: '#FEF3C7',
              border: '1px dashed #F59E0B',
              borderRadius: '8px',
              padding: '0.65rem 0.85rem',
              marginBottom: '1rem',
              cursor: maxAttemptsReached ? 'not-allowed' : 'pointer',
              fontSize: '0.825rem',
              color: '#92400E',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              opacity: maxAttemptsReached ? 0.6 : 1,
            }}
            title={maxAttemptsReached ? 'Max attempts exceeded' : 'Click to auto-fill code'}
          >
            <span>Demo OTP Code: <strong>{devOtp}</strong></span>
            <span style={{ textDecoration: 'underline', fontWeight: 700, fontSize: '0.78rem' }}>
              {maxAttemptsReached ? 'Expired' : 'Click to auto-fill'}
            </span>
          </div>
        )}

        <div className="form-group" style={{ marginBottom: '1.25rem' }}>
          <label className="form-label" style={{ fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <KeyRound size={16} color="var(--primary-600)" /> 6-Digit Email OTP *
          </label>
          <input
            type="text"
            required
            disabled={maxAttemptsReached}
            autoFocus
            maxLength="6"
            placeholder="123456"
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
            className="form-input"
            style={{
              padding: '0.75rem 0.95rem',
              fontSize: '1.3rem',
              letterSpacing: '6px',
              textAlign: 'center',
              fontWeight: 800,
              background: maxAttemptsReached ? '#F1F5F9' : '#FFFFFF',
            }}
          />
        </div>

        {maxAttemptsReached ? (
          <button
            type="button"
            onClick={onResend}
            disabled={sendingOtp}
            className="btn btn-primary"
            style={{
              width: '100%',
              fontWeight: 800,
              padding: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              fontSize: '0.95rem',
              marginBottom: '1rem',
            }}
          >
            {sendingOtp ? (
              <>
                <RefreshCw size={17} className="animate-spin" /> Sending New Verification Code...
              </>
            ) : (
              <>
                <RefreshCw size={17} /> Request New Verification Code
              </>
            )}
          </button>
        ) : (
          <button
            type="submit"
            disabled={verifyingOtp || otpCode.length !== 6}
            className="btn btn-yellow"
            style={{
              width: '100%',
              fontWeight: 800,
              padding: '0.8rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              fontSize: '0.95rem',
              marginBottom: '1rem',
            }}
          >
            {verifyingOtp ? (
              <>
                <RefreshCw size={17} className="animate-spin" /> Verifying OTP...
              </>
            ) : (
              <>
                <CheckCircle2 size={18} /> {submitLabel}
              </>
            )}
          </button>
        )}

        <div style={{ textAlign: 'center', fontSize: '0.825rem', color: 'var(--dark-500)' }}>
          Didn't receive the email code?{' '}
          {resendTimer > 0 ? (
            <span style={{ color: 'var(--dark-400)', fontWeight: 600 }}>
              Resend in {resendTimer}s
            </span>
          ) : (
            <button
              type="button"
              onClick={onResend}
              disabled={sendingOtp}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--primary-600)',
                fontWeight: 800,
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Resend Code
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
