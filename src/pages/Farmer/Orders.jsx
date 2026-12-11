import { useEffect, useState, useCallback, useRef } from "react";
import Farmerlayout from "../../Layouts/Farmerlayout";
import API from "../../api/api";
import { toast } from "react-hot-toast";

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const updatingRequest = useRef(false);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await API.get("/orders/farmer"); // ✅ CORRECT
      setOrders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load orders");
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const updateStatus = async (orderId, status) => {
    if (updatingRequest.current) return;
    updatingRequest.current = true;
    setUpdatingOrderId(orderId);
    try {
      const response = await API.put(`/orders/${orderId}/status`, { status });
      setOrders((previous) =>
        previous.map((order) =>
          order.orderId === orderId ? { ...order, ...response.data } : order
        )
      );
      toast.success(
        status === "ACCEPTED" ? "Order accepted successfully." : "Order marked as delivered."
      );
    } catch (err) {
      const message =
        typeof err.response?.data === "string"
          ? err.response.data
          : err.response?.data?.message ||
            err.response?.data?.detail ||
            err.response?.data?.error;
      toast.error(message || "Could not update this order. Please try again.");
    } finally {
      updatingRequest.current = false;
      setUpdatingOrderId(null);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  return (
    <Farmerlayout>
      <div className="max-w-6xl mx-auto p-6">
        <h1 className="text-3xl font-black mb-8">📦 Orders Received</h1>

        {loading ? (
          <p>Loading...</p>
        ) : orders.length === 0 ? (
          <p>No orders yet.</p>
        ) : (
          <div className="space-y-6">
            {orders.map((o) => (
              <div key={o.orderId} className="bg-white p-6 rounded-2xl border">
                <h2 className="font-bold text-lg">{o.productName}</h2>
                <p>Quantity: {o.quantity} kg</p>
                <p className="text-green-600 font-black">₹{o.totalPrice}</p>
                <p className="text-sm">Customer: {o.buyerUniqueId}</p>
                <p>Status: {o.status}</p>

                {String(o.status || "").toUpperCase() === "PENDING" && (
                  <button
                    onClick={() => updateStatus(o.orderId, "ACCEPTED")}
                    disabled={updatingOrderId !== null}
                    className="mt-3 px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {updatingOrderId === o.orderId ? "Accepting..." : "Accept Order"}
                  </button>
                )}

                {String(o.status || "").toUpperCase() === "ACCEPTED" && (
                  <button
                    onClick={() => updateStatus(o.orderId, "DELIVERED")}
                    disabled={updatingOrderId !== null}
                    className="mt-3 px-4 py-2 bg-green-600 text-white rounded disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {updatingOrderId === o.orderId ? "Updating..." : "Mark Delivered"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </Farmerlayout>
  );
};

export default Orders;
