import React, { useState, useEffect } from 'react';
import './App.css';

const API_URL = 'http://localhost:5000/api';

function App() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [view, setView] = useState('products');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkoutForm, setCheckoutForm] = useState({ name: '', email: '' });
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    fetchProducts();
    fetchCart();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await fetch(`${API_URL}/products`);
      const data = await res.json();
      setProducts(data);
    } catch (err) {
      setError('Failed to load products');
    }
  };

  const fetchCart = async () => {
    try {
      const res = await fetch(`${API_URL}/cart`);
      const data = await res.json();
      setCart(data);
    } catch (err) {
      setError('Failed to load cart');
    }
  };

  const addToCart = async (productId) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/cart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity: 1 })
      });
      
      if (res.ok) {
        await fetchCart();
        setError('');
      } else {
        setError('Failed to add item to cart');
      }
    } catch (err) {
      setError('Failed to add item to cart');
    }
    setLoading(false);
  };

  const removeFromCart = async (id) => {
    try {
      const res = await fetch(`${API_URL}/cart/${id}`, {
        method: 'DELETE'
      });
      
      if (res.ok) {
        await fetchCart();
      } else {
        setError('Failed to remove item');
      }
    } catch (err) {
      setError('Failed to remove item');
    }
  };

  const updateQuantity = async (id, quantity) => {
    if (quantity < 1) return;
    
    try {
      const res = await fetch(`${API_URL}/cart/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantity })
      });
      
      if (res.ok) {
        await fetchCart();
      } else {
        setError('Failed to update quantity');
      }
    } catch (err) {
      setError('Failed to update quantity');
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    
    if (!checkoutForm.name || !checkoutForm.email) {
      setError('Please fill in all fields');
      return;
    }

    if (!cart.items.length) {
      setError('Cart is empty');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: checkoutForm.name,
          customerEmail: checkoutForm.email,
          cartItems: cart.items
        })
      });
      
      if (res.ok) {
        const data = await res.json();
        setReceipt(data);
        setCheckoutForm({ name: '', email: '' });
        await fetchCart();
        setError('');
      } else {
        setError('Checkout failed');
      }
    } catch (err) {
      setError('Checkout failed');
    }
    setLoading(false);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>🛒 Vibe Commerce</h1>
        <nav>
          <button 
            onClick={() => setView('products')}
            className={view === 'products' ? 'active' : ''}
          >
            Products
          </button>
          <button 
            onClick={() => setView('cart')}
            className={view === 'cart' ? 'active' : ''}
          >
            Cart ({cart.items.length})
          </button>
        </nav>
      </header>

      {error && (
        <div className="error-banner">
          {error}
          <button onClick={() => setError('')}>×</button>
        </div>
      )}

      <main className="main">
        {view === 'products' ? (
          <div className="products-view">
            <h2>Shop Our Collection</h2>
            <div className="products-grid">
              {products.map(product => (
                <div key={product.id} className="product-card">
                  <img src={product.image} alt={product.name} />
                  <h3>{product.name}</h3>
                  <p className="description">{product.description}</p>
                  <p className="price">${product.price}</p>
                  <button 
                    onClick={() => addToCart(product.id)}
                    disabled={loading}
                    className="add-btn"
                  >
                    Add to Cart
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="cart-view">
            <h2>Shopping Cart</h2>
            
            {cart.items.length === 0 ? (
              <div className="empty-cart">
                <p>Your cart is empty</p>
                <button onClick={() => setView('products')}>Continue Shopping</button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.items.map(item => (
                    <div key={item.id} className="cart-item">
                      <img src={item.image} alt={item.name} />
                      <div className="item-details">
                        <h3>{item.name}</h3>
                        <p className="item-price">${item.price}</p>
                      </div>
                      <div className="quantity-controls">
                        <button onClick={() => updateQuantity(item.id, item.quantity - 1)}>-</button>
                        <span>{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</button>
                      </div>
                      <p className="item-total">${(item.price * item.quantity).toFixed(2)}</p>
                      <button 
                        onClick={() => removeFromCart(item.id)}
                        className="remove-btn"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <div className="cart-summary">
                  <h3>Total: ${cart.total}</h3>
                  
                  <form onSubmit={handleCheckout} className="checkout-form">
                    <h3>Checkout</h3>
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={checkoutForm.name}
                      onChange={(e) => setCheckoutForm({...checkoutForm, name: e.target.value})}
                      required
                    />
                    <input
                      type="email"
                      placeholder="Email Address"
                      value={checkoutForm.email}
                      onChange={(e) => setCheckoutForm({...checkoutForm, email: e.target.value})}
                      required
                    />
                    <button type="submit" disabled={loading}>
                      {loading ? 'Processing...' : 'Place Order'}
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {receipt && (
        <div className="modal-overlay" onClick={() => setReceipt(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>✅ Order Confirmed!</h2>
            <p><strong>Order ID:</strong> #{receipt.orderId}</p>
            <p><strong>Name:</strong> {receipt.customerName}</p>
            <p><strong>Email:</strong> {receipt.customerEmail}</p>
            <p><strong>Total:</strong> ${receipt.total}</p>
            <p><strong>Date:</strong> {new Date(receipt.timestamp).toLocaleString()}</p>
            
            <h3>Items:</h3>
            <ul>
              {receipt.items.map(item => (
                <li key={item.id}>
                  {item.name} × {item.quantity} - ${(item.price * item.quantity).toFixed(2)}
                </li>
              ))}
            </ul>
            
            <button onClick={() => {
              setReceipt(null);
              setView('products');
            }}>
              Continue Shopping
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;