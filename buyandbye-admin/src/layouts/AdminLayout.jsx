import { useState, useEffect, useRef, useCallback } from 'react';
import { Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { BellRing, ArrowRight, X, Sparkles } from 'lucide-react';
import Sidebar from '../components/layout/Sidebar';
import Topbar from '../components/layout/Topbar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { orderService } from '../services/orderService';
import { productService } from '../services/productService';
import { formatCurrency } from '../utils/formatters';
import LoadingSpinner from '../components/common/LoadingSpinner';

const ORDER_POLL_INTERVAL_MS = 8000;
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api').replace(/\/+$/, '');

function formatRelativeTime(dateInput) {
  if (!dateInput) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateInput).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec <= 5 ? 'Just now' : `${diffSec}s ago`}`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function summarizeOrderItems(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  if (items.length === 0) return 'Order items';
  const first = items[0]?.name || items[0]?.product_name || 'Item';
  return items.length === 1 ? first : `${first} + ${items.length - 1} more`;
}

function playOrderAlertChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.08, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.19);
    });
  } catch {
    // Ignore autoplay blocks if admin has not interacted yet
  }
}

const AdminLayout = () => {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return localStorage.getItem('buyandbye_sidebar_collapsed') === 'true';
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);
  const [totalOrdersCount, setTotalOrdersCount] = useState(0);
  const [latestOrders, setLatestOrders] = useState([]);
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [newOrderAlertActive, setNewOrderAlertActive] = useState(false);
  const [orderBarDismissedForId, setOrderBarDismissedForId] = useState(null);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [stockAlerts, setStockAlerts] = useState([]);
  const [, setTimeTick] = useState(0);

  const knownOrderIdsRef = useRef(null);

  const buildOrderNotificationList = useCallback((ordersList, stockList) => {
    const orderNotifs = ordersList.slice(0, 6).map((ord, idx) => ({
      type: 'order',
      isLatest: idx === 0,
      orderId: ord.order_id,
      status: ord.order_status || 'Pending',
      title: `Order ${ord.order_id} • ${ord.order_status || 'Pending'}`,
      message: `${ord.customer?.name || 'Customer'} (${summarizeOrderItems(ord)}) — ${formatCurrency(ord.total_amount)}`,
      time: formatRelativeTime(ord.created_at || ord.date),
      link: '/orders',
    }));
    return [...orderNotifs, ...stockList];
  }, []);

  const announceNewCustomerOrders = useCallback((freshOrders) => {
    if (!Array.isArray(freshOrders) || freshOrders.length === 0) return;
    const newest = freshOrders[0];
    setNewOrderCount((prev) => prev + freshOrders.length);
    setNewOrderAlertActive(true);
    setOrderBarDismissedForId(null);
    playOrderAlertChime();
    toastRef.current.success(
      `${newest.order_id} placed by ${newest.customer?.name || 'Customer'} (${summarizeOrderItems(newest)}) • ${formatCurrency(newest.total_amount)}`,
      freshOrders.length > 1 ? `${freshOrders.length} New Customer Orders!` : 'New Customer Order Placed!'
    );
    window.dispatchEvent(new CustomEvent('buyandbye:orders-updated'));
  }, []);

  const fetchLiveMetrics = useCallback(async ({ includeStock = true } = {}) => {
    try {
      const [stats, allOrders] = await Promise.all([
        orderService.getStats(),
        orderService.getAll({ sortBy: 'date', sortOrder: 'desc' }),
      ]);

      const ordersList = Array.isArray(allOrders) ? allOrders : [];
      const pendingOrders = ordersList.filter(
        (o) => String(o.order_status || '').toLowerCase() === 'pending'
      );

      setLatestOrders(ordersList.slice(0, 6));
      setPendingOrdersCount(ordersList.length > 0 ? pendingOrders.length : stats.pendingOrders || 0);
      setTotalOrdersCount(ordersList.length || stats.totalOrders || 0);
      setLowStockCount((stats.lowStockProducts || 0) + (stats.outOfStockProducts || 0));

      const currentIds = new Set(ordersList.map((o) => o.order_id));
      if (knownOrderIdsRef.current !== null) {
        const newlyArrived = ordersList.filter((o) => !knownOrderIdsRef.current.has(o.order_id));
        if (newlyArrived.length > 0) {
          announceNewCustomerOrders(newlyArrived);
        }
      }
      knownOrderIdsRef.current = currentIds;

      if (includeStock) {
        const [lowStockItems, outOfStockItems] = await Promise.all([
          productService.getAll({ status: 'low_stock' }),
          productService.getAll({ status: 'out_of_stock' }),
        ]);

        const nextStockAlerts = [];
        if (outOfStockItems.length > 0) {
          nextStockAlerts.push({
            type: 'stock',
            title: 'Critical: Stock Depleted',
            message: `${outOfStockItems[0].product_name} is completely out of stock.`,
            time: 'Inventory alert',
            link: '/inventory',
          });
        }
        if (lowStockItems.length > 0) {
          nextStockAlerts.push({
            type: 'stock',
            title: 'Low Inventory Warning',
            message: `${lowStockItems[0].product_name} has only ${lowStockItems[0].stock} units left.`,
            time: 'Inventory alert',
            link: '/inventory',
          });
        }
        setStockAlerts(nextStockAlerts);
      }
    } catch (err) {
      console.error('Failed to load layout metrics:', err);
    }
  }, [announceNewCustomerOrders]);

  // Clear unread new-order alert badge when admin navigates to /orders
  useEffect(() => {
    if (location.pathname === '/orders') {
      setNewOrderCount(0);
      setNewOrderAlertActive(false);
    }
  }, [location.pathname]);

  // Live SSE stream + polling fallback + relative-time ticker
  useEffect(() => {
    if (!isAuthenticated) return;

    fetchLiveMetrics({ includeStock: true });

    let eventSource = null;
    try {
      eventSource = new EventSource(`${API_BASE_URL}/orders/stream`);

      eventSource.addEventListener('new_order', (event) => {
        try {
          const newOrder = JSON.parse(event.data);
          if (!newOrder?.order_id) return;
          if (!knownOrderIdsRef.current) {
            knownOrderIdsRef.current = new Set();
          }
          if (!knownOrderIdsRef.current.has(newOrder.order_id)) {
            knownOrderIdsRef.current.add(newOrder.order_id);
            setLatestOrders((prev) => [newOrder, ...prev.filter((o) => o.order_id !== newOrder.order_id)].slice(0, 6));
            setTotalOrdersCount((prev) => prev + 1);
            if (String(newOrder.order_status || 'Pending').toLowerCase() === 'pending') {
              setPendingOrdersCount((prev) => prev + 1);
            }
            announceNewCustomerOrders([newOrder]);
          }
        } catch {
          fetchLiveMetrics({ includeStock: false });
        }
      });

      eventSource.addEventListener('order_status', () => {
        fetchLiveMetrics({ includeStock: false });
        window.dispatchEvent(new CustomEvent('buyandbye:orders-updated'));
      });
    } catch {
      // Fallback polling continues cleanly if EventSource is unavailable
    }

    const intervalId = setInterval(() => {
      fetchLiveMetrics({ includeStock: false });
    }, ORDER_POLL_INTERVAL_MS);

    const tickerId = setInterval(() => {
      setTimeTick((t) => t + 1);
    }, 15000);

    const handleFocus = () => {
      fetchLiveMetrics({ includeStock: false });
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      if (eventSource) eventSource.close();
      clearInterval(intervalId);
      clearInterval(tickerId);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isAuthenticated, location.pathname, fetchLiveMetrics, announceNewCustomerOrders]);

  const toggleSidebarCollapse = () => {
    const nextState = !sidebarCollapsed;
    setSidebarCollapsed(nextState);
    localStorage.setItem('buyandbye_sidebar_collapsed', String(nextState));
  };

  const handleOpenOrders = () => {
    setNewOrderCount(0);
    setNewOrderAlertActive(false);
    navigate('/orders');
  };

  const handleClearNotifications = () => {
    setNewOrderCount(0);
    setNewOrderAlertActive(false);
    setStockAlerts([]);
  };

  const notifications = buildOrderNotificationList(latestOrders, stockAlerts);
  const newestOrder = latestOrders[0] || null;
  const showOrderBar =
    Boolean(newestOrder) &&
    location.pathname !== '/orders' &&
    orderBarDismissedForId !== newestOrder.order_id;

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSpinner text="Initializing BuyAndBye Admin..." />
      </div>
    );
  }

  // Redirect to /login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return (
    <div className="admin-layout">
      {/* Sidebar Navigation */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        pendingOrdersCount={pendingOrdersCount}
        lowStockCount={lowStockCount}
      />

      {/* Main Content Area */}
      <div
        className={`admin-main ${
          sidebarCollapsed ? 'sidebar-collapsed' : 'sidebar-expanded'
        }`}
      >
        <Topbar
          collapsed={sidebarCollapsed}
          onOpenMobile={() => setMobileOpen(true)}
          notifications={notifications}
          onClearNotifications={handleClearNotifications}
          pendingOrdersCount={pendingOrdersCount}
          totalOrdersCount={totalOrdersCount}
          newOrderCount={newOrderCount}
          newOrderAlertActive={newOrderAlertActive}
          latestOrder={newestOrder}
          onOpenOrders={handleOpenOrders}
        />

        {/* Live Customer Order Notification Bar */}
        {showOrderBar && (
          <div
            role="region"
            aria-label="Latest customer order live notification bar"
            style={{
              background: newOrderAlertActive
                ? 'linear-gradient(90deg, #dcfce7 0%, #dbeafe 60%, #fef3c7 100%)'
                : 'linear-gradient(90deg, #eff6ff 0%, #f8fafc 100%)',
              borderBottom: newOrderAlertActive ? '1.5px solid #22c55e' : '1px solid #bfdbfe',
              padding: '9px var(--spacing-6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              transition: 'background 0.25s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
              <span
                className="live-order-pulse-dot"
                style={{
                  width: '9px',
                  height: '9px',
                  borderRadius: '50%',
                  backgroundColor: newOrderAlertActive ? '#16a34a' : '#2563eb',
                  flexShrink: 0,
                }}
              />
              {newOrderAlertActive ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: '#16a34a',
                    color: '#ffffff',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    letterSpacing: '0.03em',
                    flexShrink: 0,
                  }}
                >
                  <Sparkles size={11} />
                  {newOrderCount > 1 ? `${newOrderCount} NEW ORDERS` : 'NEW ORDER ALERT'}
                </span>
              ) : (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-full)',
                    backgroundColor: '#dbeafe',
                    color: '#1d4ed8',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  <BellRing size={11} />
                  LATEST ORDER
                </span>
              )}

              <div
                onClick={handleOpenOrders}
                title="Click to open Customer Orders"
                style={{
                  fontSize: 'var(--font-size-xs)',
                  color: '#0f172a',
                  fontWeight: 500,
                  cursor: 'pointer',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                <strong>{newestOrder.order_id}</strong> by{' '}
                <strong>{newestOrder.customer?.name || 'Customer'}</strong> ({summarizeOrderItems(newestOrder)})
                {' • '}
                <strong>{formatCurrency(newestOrder.total_amount)}</strong>
                {' • '}
                <span style={{ color: '#475569' }}>
                  {newestOrder.order_status || 'Pending'} • {formatRelativeTime(newestOrder.created_at || newestOrder.date)}
                </span>
                {pendingOrdersCount > 0 && (
                  <span style={{ color: '#1d4ed8', fontWeight: 700 }}>
                    {` (${pendingOrdersCount} pending)`}
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <button
                type="button"
                onClick={handleOpenOrders}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-full)',
                  border: 'none',
                  backgroundColor: newOrderAlertActive ? '#16a34a' : '#2563eb',
                  color: '#ffffff',
                  fontSize: 'var(--font-size-xs)',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span>View Orders</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewOrderAlertActive(false);
                  setOrderBarDismissedForId(newestOrder.order_id);
                }}
                aria-label="Dismiss order notification bar"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  border: 'none',
                  backgroundColor: 'rgba(15, 23, 42, 0.08)',
                  color: '#475569',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}

        <main className="admin-content">
          <Outlet />
        </main>
      </div>

      <style>{`
        @keyframes liveOrderPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.45); }
          50% { box-shadow: 0 0 0 6px rgba(22, 163, 74, 0); }
        }
        .live-order-pulse-dot {
          animation: liveOrderPulse 1.6s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
};

export default AdminLayout;
