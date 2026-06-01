// =============================================
// DataMark Technologies - Cart Module
// =============================================

const Cart = {
  items: [],

  load() { this.items = getCart(); },
  save() { saveCart(this.items); this.render(); },

  add(product) {
    this.load();
    const ex = this.items.find(i => i.id === product.id);
    if (ex) ex.qty++;
    else this.items.push({ ...product, qty: 1 });
    this.save();
  },

  remove(id) {
    this.items = this.items.filter(i => i.id !== id);
    this.save();
  },

  updateQty(id, delta) {
    const item = this.items.find(i => i.id === id);
    if (item) { item.qty = Math.max(1, item.qty + delta); this.save(); }
  },

  clear() { this.items = []; this.save(); },

  get total() { return this.items.reduce((s, i) => s + i.price * i.qty, 0); },
  get count() { return this.items.reduce((s, i) => s + i.qty, 0); },

  render() {
    const body = document.getElementById('cartDrawerBody');
    const footer = document.getElementById('cartDrawerFooter');
    const count = document.getElementById('cartDrawerCount');
    if (!body) return;

    if (count) count.textContent = this.count;

    if (this.items.length === 0) {
      body.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon"><img class="inline-icon" src="images/icon-cart.svg" alt="Cart" style="margin-right:0"></div>
          <div class="empty-state-title">Cart is empty</div>
          <div class="empty-state-sub">Browse our products and add items!</div>
          <button class="btn btn-primary" onclick="closeCartDrawer();window.location.href='shop.html'">Shop Now</button>
        </div>`;
      if (footer) footer.style.display = 'none';
      return;
    }

    body.innerHTML = this.items.map(item => {
      const image = item.image || item.image_url || 'images/placeholder.svg';
      return `
      <div class="cart-item">
        <div class="cart-item-img"><img src="${image}" alt="${item.name}"></div>
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-price">${formatPrice(item.price)}</div>
          <div class="qty-control">
            <button class="qty-btn" onclick="Cart.updateQty(${item.id},-1)">−</button>
            <span class="qty-val">${item.qty}</span>
            <button class="qty-btn" onclick="Cart.updateQty(${item.id},1)">+</button>
          </div>
        </div>
        <button class="cart-remove" onclick="Cart.remove(${item.id})">✕</button>
      </div>`;
    }).join('');

    if (footer) {
      footer.style.display = 'block';
      footer.innerHTML = `
        <div class="cart-total-row"><span>Subtotal</span><span>${formatPrice(this.total)}</span></div>
        <div class="cart-total-row"><span>Shipping</span><span>${formatPrice(15)}</span></div>
        <div class="cart-total-row grand"><span>Total</span><span>${formatPrice(this.total + 15)}</span></div>
        <button class="btn btn-primary btn-block" style="margin-top:12px" onclick="window.location.href='cart.html'">View Cart & Checkout</button>`;
    }
  }
};

// Global helpers
function openCartDrawer() {
  Cart.load(); Cart.render();
  document.getElementById('cartDrawer').classList.add('open');
  document.getElementById('pageOverlay').classList.add('show');
}
function closeCartDrawer() {
  document.getElementById('cartDrawer')?.classList.remove('open');
  document.getElementById('pageOverlay')?.classList.remove('show');
}

document.addEventListener('DOMContentLoaded', () => {
  Cart.load();
  Cart.render();
  document.getElementById('pageOverlay')?.addEventListener('click', () => {
    closeCartDrawer();
    closeModal();
  });
});
