const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const app = express();

app.use(cors());
app.use(express.json());

const db = new sqlite3.Database(':memory:');

db.serialize(() => {
  db.run(`CREATE TABLE products (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    image TEXT,
    description TEXT
  )`);

  db.run(`CREATE TABLE cart (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    productId INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (productId) REFERENCES products(id)
  )`);

  db.run(`CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customerName TEXT NOT NULL,
    customerEmail TEXT NOT NULL,
    total REAL NOT NULL,
    items TEXT NOT NULL,
    timestamp TEXT NOT NULL
  )`);

  const products = [
    { id: 1, name: 'Wireless Headphones', price: 79.99, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400', description: 'Premium sound quality' },
    { id: 2, name: 'Smart Watch', price: 199.99, image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400', description: 'Fitness tracking' },
    { id: 3, name: 'Laptop Backpack', price: 49.99, image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=400', description: 'Durable and spacious' },
    { id: 4, name: 'USB-C Hub', price: 34.99, image: 'https://images.unsplash.com/photo-1625948515291-69613efd103f?w=400', description: '7-in-1 adapter' },
    { id: 5, name: 'Mechanical Keyboard', price: 129.99, image: 'https://images.unsplash.com/photo-1595225476474-87563907a212?w=400', description: 'RGB backlit' },
    { id: 6, name: 'Wireless Mouse', price: 39.99, image: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=400', description: 'Ergonomic design' },
    { id: 7, name: 'Phone Stand', price: 19.99, image: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=400', description: 'Adjustable stand' },
    { id: 8, name: 'Portable Charger', price: 44.99, image: 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=400', description: '20000mAh power bank' }
  ];

  const stmt = db.prepare('INSERT INTO products (id, name, price, image, description) VALUES (?, ?, ?, ?, ?)');
  products.forEach(p => stmt.run(p.id, p.name, p.price, p.image, p.description));
  stmt.finalize();
});

app.get('/api/products', (req, res) => {
  db.all('SELECT * FROM products', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

app.post('/api/cart', (req, res) => {
  const { productId, quantity } = req.body;

  if (!productId || !quantity || quantity < 1) {
    return res.status(400).json({ error: 'Invalid productId or quantity' });
  }

  db.get('SELECT * FROM products WHERE id = ?', [productId], (err, product) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    db.get('SELECT * FROM cart WHERE productId = ?', [productId], (err, existingItem) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (existingItem) {
        const newQty = existingItem.quantity + quantity;
        db.run('UPDATE cart SET quantity = ? WHERE id = ?', [newQty, existingItem.id], (err) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          res.json({ message: 'Cart updated', id: existingItem.id, quantity: newQty });
        });
      } else {
        db.run('INSERT INTO cart (productId, quantity) VALUES (?, ?)', [productId, quantity], function(err) {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          res.json({ message: 'Item added to cart', id: this.lastID });
        });
      }
    });
  });
});

app.get('/api/cart', (req, res) => {
  db.all(`
    SELECT c.id, c.quantity, p.id as productId, p.name, p.price, p.image
    FROM cart c
    JOIN products p ON c.productId = p.id
  `, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const total = rows.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    res.json({ items: rows, total: total.toFixed(2) });
  });
});

app.delete('/api/cart/:id', (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM cart WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }
    res.json({ message: 'Item removed from cart' });
  });
});

app.put('/api/cart/:id', (req, res) => {
  const { id } = req.params;
  const { quantity } = req.body;

  if (!quantity || quantity < 1) {
    return res.status(400).json({ error: 'Invalid quantity' });
  }

  db.run('UPDATE cart SET quantity = ? WHERE id = ?', [quantity, id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }
    res.json({ message: 'Quantity updated' });
  });
});

app.post('/api/checkout', (req, res) => {
  const { customerName, customerEmail, cartItems } = req.body;

  if (!customerName || !customerEmail || !cartItems || cartItems.length === 0) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const total = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const timestamp = new Date().toISOString();

  db.run(
    'INSERT INTO orders (customerName, customerEmail, total, items, timestamp) VALUES (?, ?, ?, ?, ?)',
    [customerName, customerEmail, total.toFixed(2), JSON.stringify(cartItems), timestamp],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      db.run('DELETE FROM cart', (err) => {
        if (err) {
          console.error('Error clearing cart:', err);
        }
      });

      res.json({
        orderId: this.lastID,
        customerName,
        customerEmail,
        total: total.toFixed(2),
        items: cartItems,
        timestamp,
        message: 'Order placed successfully!'
      });
    }
  );
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});