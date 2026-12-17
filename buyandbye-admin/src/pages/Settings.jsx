import { useState, useEffect, useRef } from 'react';
import {
  User,
  Store,
  Bell,
  Save,
  Upload,
  Trash2,
  Lock,
  ShieldCheck,
} from 'lucide-react';

import PageHeader from '../components/layout/PageHeader';
import Button from '../components/common/Button';
import AdminAvatar from '../components/common/AdminAvatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import api from '../services/api';
import { getStored, setStored, STORAGE_KEYS } from '../services/storage';

const Settings = () => {
  const { admin, updateProfile } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'store' | 'notifications'

  // Admin Profile Form
  const [profileForm, setProfileForm] = useState({
    name: admin?.name || 'Rahul Muthuraman',
    username: admin?.username || 'admin',
    email: admin?.email || 'therahulmuthuraman@gmail.com',
    avatar: admin?.avatar || '',
    role: admin?.role || 'Super Administrator',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [loginLogs, setLoginLogs] = useState([]);
  const avatarInputRef = useRef(null);

  useEffect(() => {
    if (admin) {
      setProfileForm({
        name: admin.name || 'Rahul Muthuraman',
        username: admin.username || 'admin',
        email: admin.email || 'therahulmuthuraman@gmail.com',
        avatar: admin.avatar || '',
        role: admin.role || 'Super Administrator',
      });
    }
  }, [admin]);

  useEffect(() => {
    authService.getLoginLogs().then((logs) => {
      if (Array.isArray(logs)) {
        setLoginLogs(logs);
      }
    });
  }, []);

  const handleRemoveAvatar = async () => {
    const nextProfile = { ...profileForm, avatar: '' };
    setProfileForm(nextProfile);
    setProfileSaving(true);
    try {
      await updateProfile(nextProfile);
      toast.success('Profile photo removed');
    } catch {
      toast.error('Failed to remove profile photo');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file (PNG, JPG, WEBP, GIF)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be 5MB or less.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setProfileForm((prev) => ({ ...prev, avatar: event.target.result }));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const webp = canvas.toDataURL('image/webp', 0.85);
        const dataUrl = webp.startsWith('data:image/webp')
          ? webp
          : canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85);
        setProfileForm((prev) => ({ ...prev, avatar: dataUrl }));
      };
      img.onerror = () => {
        setProfileForm((prev) => ({ ...prev, avatar: event.target.result }));
      };
      img.src = event.target.result;
    };
    reader.onerror = () => toast.error('Failed to read image file from device');
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Password Form State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Store Settings Form
  const [storeForm, setStoreForm] = useState({
    storeName: 'BuyAndBye',
    supportEmail: 'support@buyandbye.com',
    phone: '+91 800 289 293',
    currency: 'INR',
    taxRate: '5.0',
    lowStockThreshold: '10',
  });
  const [storeSaving, setStoreSaving] = useState(false);
  const [adImage, setAdImage] = useState('');
  const [adSaving, setAdSaving] = useState(false);
  const adInputRef = useRef(null);

  useEffect(() => {
    api
      .get('/settings/profile-ad')
      .then((res) => {
        if (res?.image) setAdImage(res.image);
      })
      .catch(() => {});
  }, []);

  const handleAdFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name || '')) {
      toast.error('Please select a valid image file (PNG, JPG, JPEG, WEBP, GIF)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image size must be 10MB or less.');
      return;
    }

    const uploadWebp = async (webpDataUrl) => {
      setAdSaving(true);
      try {
        const res = await api.put('/settings/profile-ad', { image: webpDataUrl });
        setAdImage(res?.image || webpDataUrl);
        toast.success('Advertisement poster converted to WebP and uploaded!');
      } catch (err) {
        toast.error(err?.message || 'Failed to upload advertisement poster');
      } finally {
        setAdSaving(false);
      }
    };

    const reader = new FileReader();
    reader.onload = (event) => {
      const rawUrl = event.target?.result;
      if (!rawUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          uploadWebp(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const webpDataUrl = canvas.toDataURL('image/webp', 0.85);
        uploadWebp(webpDataUrl.startsWith('data:image/webp') ? webpDataUrl : rawUrl);
      };
      img.onerror = () => uploadWebp(rawUrl);
      img.src = rawUrl;
    };
    reader.onerror = () => toast.error('Failed to read image file');
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveAd = async () => {
    setAdSaving(true);
    try {
      await api.put('/settings/profile-ad', { image: '' });
      setAdImage('');
      toast.success('Advertisement poster removed (default chatbot restored)');
    } catch {
      toast.error('Failed to remove advertisement poster');
    } finally {
      setAdSaving(false);
    }
  };

  // Notifications Form
  const [notifPreferences, setNotifPreferences] = useState({
    orderNotifications: true,
    lowStockAlerts: true,
    dailyReportDigest: false,
  });
  const [notifSaving, setNotifSaving] = useState(false);

  // Load persisted store settings
  useEffect(() => {
    const savedSettings = getStored(STORAGE_KEYS.SETTINGS);
    if (savedSettings) {
      setStoreForm({
        storeName: savedSettings.storeName || 'BuyAndBye',
        supportEmail: savedSettings.supportEmail || 'support@buyandbye.com',
        phone: savedSettings.phone || '+91 800 289 293',
        currency: savedSettings.currency || 'INR',
        taxRate: String(savedSettings.taxRate || '5.0'),
        lowStockThreshold: String(savedSettings.lowStockThreshold || '10'),
      });
      setNotifPreferences({
        orderNotifications: savedSettings.orderNotifications ?? true,
        lowStockAlerts: savedSettings.lowStockAlerts ?? true,
        dailyReportDigest: savedSettings.dailyReportDigest ?? false,
      });
    }
  }, []);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      await updateProfile(profileForm);
      toast.success('Administrator profile updated successfully');
    } catch (err) {
      toast.error('Failed to update profile');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      toast.error('Please fill in your current and new passwords.');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      toast.error('New password must be at least 6 characters long.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New password and confirmation do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await authService.changePassword(
        passwordForm.currentPassword,
        passwordForm.newPassword
      );
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Administrator password updated successfully');
    } catch (err) {
      toast.error(err?.message || 'Failed to update password');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleStoreSubmit = (e) => {
    e.preventDefault();
    setStoreSaving(true);
    try {
      const current = getStored(STORAGE_KEYS.SETTINGS) || {};
      const updated = {
        ...current,
        ...storeForm,
        taxRate: parseFloat(storeForm.taxRate) || 5.0,
        lowStockThreshold: parseInt(storeForm.lowStockThreshold, 10) || 10,
      };
      setStored(STORAGE_KEYS.SETTINGS, updated);
      toast.success('Store configuration saved successfully');
    } catch (err) {
      toast.error('Failed to save store settings');
    } finally {
      setStoreSaving(false);
    }
  };

  const handleNotifSubmit = (e) => {
    e.preventDefault();
    setNotifSaving(true);
    try {
      const current = getStored(STORAGE_KEYS.SETTINGS) || {};
      const updated = { ...current, ...notifPreferences };
      setStored(STORAGE_KEYS.SETTINGS, updated);
      toast.success('Notification preferences updated');
    } catch (err) {
      toast.error('Failed to update notification settings');
    } finally {
      setNotifSaving(false);
    }
  };

  const tabs = [
    { id: 'profile', label: 'Admin Profile', icon: User },
    { id: 'password', label: 'Change Password', icon: Lock },
    { id: 'store', label: 'Store Information', icon: Store },
    { id: 'notifications', label: 'Notification Preferences', icon: Bell },
  ];

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Manage administrator credentials, security access, store configurations, and notification alerts"
      />

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '240px 1fr',
          gap: 'var(--spacing-6)',
        }}
        className="settings-layout"
      >
        {/* Navigation Sidebar */}
        <div className="admin-card" style={{ padding: 'var(--spacing-3)', height: 'fit-content' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--spacing-3)',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-md)',
                    border: 'none',
                    backgroundColor: isActive ? 'var(--color-primary-light)' : 'transparent',
                    color: isActive ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                    fontWeight: isActive ? 600 : 500,
                    fontSize: 'var(--font-size-sm)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all var(--transition-fast)',
                  }}
                >
                  <Icon size={16} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Settings Tab Panels */}
        <div className="admin-card">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <div className="admin-card-body">
              <h3 style={{ marginBottom: 'var(--spacing-1)' }}>Administrator Profile</h3>
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--spacing-6)' }}>
                Personal administrator information and display identity in BuyAndBye Admin
              </p>

              <form onSubmit={handleProfileSubmit}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-4)', marginBottom: 'var(--spacing-6)', flexWrap: 'wrap' }}>
                  <AdminAvatar
                    src={profileForm.avatar}
                    alt="Admin Avatar"
                    size={72}
                    border="2px solid var(--color-primary)"
                  />
                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <label className="form-label" style={{ marginBottom: '6px', display: 'block' }}>
                      Profile Photo
                    </label>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarFileChange}
                      style={{ display: 'none' }}
                    />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-2)', flexWrap: 'wrap' }}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        icon={Upload}
                        onClick={() => avatarInputRef.current?.click()}
                      >
                        {profileForm.avatar ? 'Change Photo' : 'Upload from Device'}
                      </Button>
                      {profileForm.avatar && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          onClick={handleRemoveAvatar}
                          disabled={profileSaving}
                          style={{ color: 'var(--color-danger)' }}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    <span style={{ display: 'block', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                      PNG, JPG, or WEBP up to 5MB. Leave empty to display the default user icon.
                    </span>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                      type="text"
                      className="form-input"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Username</label>
                    <input
                      type="text"
                      className="form-input"
                      value={profileForm.username}
                      onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input
                      type="email"
                      className="form-input"
                      value={profileForm.email}
                      disabled
                      style={{ backgroundColor: 'var(--color-bg-subtle)' }}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Access Role</label>
                    <input
                      type="text"
                      className="form-input"
                      value={profileForm.role}
                      disabled
                      style={{ backgroundColor: 'var(--color-bg-subtle)' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--spacing-4)' }}>
                  <Button type="submit" variant="primary" icon={Save} loading={profileSaving}>
                    Save Profile Changes
                  </Button>
                </div>
              </form>

              <div style={{ marginTop: 'var(--spacing-8)', paddingTop: 'var(--spacing-6)', borderTop: '1px solid var(--color-border-default)' }}>
                <h4 style={{ marginBottom: 'var(--spacing-1)' }}>Recent Login Activity</h4>
                <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--spacing-4)' }}>
                  Recent administrator sign-in attempts and timestamps
                </p>
                {loginLogs.length === 0 ? (
                  <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                    No login activity recorded yet.
                  </p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--font-size-xs)' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid var(--color-border-default)', textAlign: 'left', color: 'var(--color-text-muted)' }}>
                          <th style={{ padding: '8px 10px' }}>User Name</th>
                          <th style={{ padding: '8px 10px' }}>Status</th>
                          <th style={{ padding: '8px 10px' }}>Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loginLogs.slice(0, 10).map((log, idx) => (
                          <tr key={log._id || log.id || idx} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                            <td style={{ padding: '8px 10px', fontWeight: 600 }}>{log.name}</td>
                            <td style={{ padding: '8px 10px' }}>{log.status || 'login_success'}</td>
                            <td style={{ padding: '8px 10px', color: 'var(--color-text-muted)' }}>
                              {log.login_at ? new Date(log.login_at).toLocaleString() : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Password Tab */}
          {activeTab === 'password' && (
            <div className="admin-card-body">
              <h3 style={{ marginBottom: 'var(--spacing-1)' }}>Change Password</h3>
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--spacing-6)' }}>
                Ensure your administrator account uses a robust, secure password
              </p>

              <form onSubmit={handlePasswordSubmit} style={{ maxWidth: '480px' }}>
                <div className="form-group">
                  <label className="form-label">
                    Current Password <span className="required">*</span>
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    value={passwordForm.currentPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                    placeholder="Enter current password (e.g. admin123)"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    New Password <span className="required">*</span>
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                    placeholder="Minimum 6 characters"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Confirm New Password <span className="required">*</span>
                  </label>
                  <input
                    type="password"
                    className="form-input"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                    placeholder="Re-enter new password"
                    required
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: 'var(--spacing-4)' }}>
                  <Button type="submit" variant="primary" icon={ShieldCheck} loading={passwordSaving}>
                    Update Password
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* Store Information Tab */}
          {activeTab === 'store' && (
            <div className="admin-card-body">
              <h3 style={{ marginBottom: 'var(--spacing-1)' }}>Store & Catalog Configuration</h3>
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--spacing-6)' }}>
                General store credentials, customer support details, currency, and tax parameters
              </p>

              <div style={{ marginBottom: 'var(--spacing-6)', padding: 'var(--spacing-4)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-default)', backgroundColor: 'var(--color-bg-subtle)' }}>
                <h4 style={{ marginBottom: '4px', fontSize: 'var(--font-size-sm)' }}>Customer Profile Advertisement Poster</h4>
                <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--spacing-3)' }}>
                  Upload an advertisement poster to display on the left side of the Customer Profile page. If none is uploaded, the AI chatbot is shown.
                </p>
                <input
                  ref={adInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAdFileChange}
                  style={{ display: 'none' }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-3)', flexWrap: 'wrap' }}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={Upload}
                    loading={adSaving}
                    onClick={() => adInputRef.current?.click()}
                  >
                    {adImage ? 'Change Advertisement Image' : 'Upload Advertisement Image'}
                  </Button>
                  {adImage && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={Trash2}
                      disabled={adSaving}
                      onClick={handleRemoveAd}
                      style={{ color: 'var(--color-danger)' }}
                    >
                      Remove Poster
                    </Button>
                  )}
                </div>
                {adImage && (
                  <div style={{ marginTop: 'var(--spacing-3)' }}>
                    <img
                      src={adImage}
                      alt="Advertisement Poster Preview"
                      style={{ maxHeight: '160px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border-default)', objectFit: 'cover' }}
                    />
                  </div>
                )}
              </div>

              <form onSubmit={handleStoreSubmit}>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">E-Commerce Brand Name</label>
                    <input
                      type="text"
                      className="form-input"
                      value={storeForm.storeName}
                      onChange={(e) => setStoreForm({ ...storeForm, storeName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Support Email</label>
                    <input
                      type="email"
                      className="form-input"
                      value={storeForm.supportEmail}
                      onChange={(e) => setStoreForm({ ...storeForm, supportEmail: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Default Currency</label>
                    <select
                      className="form-select"
                      value={storeForm.currency}
                      onChange={(e) => setStoreForm({ ...storeForm, currency: e.target.value })}
                    >
                      <option value="INR">Indian Rupee (₹ INR)</option>
                      <option value="USD">US Dollar ($ USD)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Standard GST / Tax Rate (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      className="form-input"
                      value={storeForm.taxRate}
                      onChange={(e) => setStoreForm({ ...storeForm, taxRate: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ maxWidth: '300px' }}>
                  <label className="form-label">Default Low-Stock Alert Threshold</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={storeForm.lowStockThreshold}
                    onChange={(e) => setStoreForm({ ...storeForm, lowStockThreshold: e.target.value })}
                  />
                  <span className="form-hint">Products falling below this quantity trigger dashboard warnings</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--spacing-4)' }}>
                  <Button type="submit" variant="primary" icon={Save} loading={storeSaving}>
                    Save Store Settings
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* Notifications Tab */}
          {activeTab === 'notifications' && (
            <div className="admin-card-body">
              <h3 style={{ marginBottom: 'var(--spacing-1)' }}>Notification Preferences</h3>
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--spacing-6)' }}>
                Configure real-time in-app alerts and administrative digest reports
              </p>

              <form onSubmit={handleNotifSubmit}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-4)' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 'var(--spacing-3)',
                      padding: 'var(--spacing-3)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border-default)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={notifPreferences.orderNotifications}
                      onChange={(e) =>
                        setNotifPreferences({ ...notifPreferences, orderNotifications: e.target.checked })
                      }
                      style={{ marginTop: '3px', accentColor: 'var(--color-primary)' }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
                        Instant Order Alerts
                      </div>
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                        Receive topbar notifications immediately when a customer submits a new order
                      </div>
                    </div>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 'var(--spacing-3)',
                      padding: 'var(--spacing-3)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border-default)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={notifPreferences.lowStockAlerts}
                      onChange={(e) =>
                        setNotifPreferences({ ...notifPreferences, lowStockAlerts: e.target.checked })
                      }
                      style={{ marginTop: '3px', accentColor: 'var(--color-primary)' }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
                        Low Inventory Warnings
                      </div>
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                        Alert administrator when stock levels fall below safety thresholds
                      </div>
                    </div>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 'var(--spacing-3)',
                      padding: 'var(--spacing-3)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border-default)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={notifPreferences.dailyReportDigest}
                      onChange={(e) =>
                        setNotifPreferences({ ...notifPreferences, dailyReportDigest: e.target.checked })
                      }
                      style={{ marginTop: '3px', accentColor: 'var(--color-primary)' }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
                        Daily Performance Digest
                      </div>
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
                        Compile daily summary of settled revenue, top products, and fulfillment velocity
                      </div>
                    </div>
                  </label>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--spacing-6)' }}>
                  <Button type="submit" variant="primary" icon={Save} loading={notifSaving}>
                    Save Preferences
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          .settings-layout {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
};

export default Settings;
