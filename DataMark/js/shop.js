// =============================================
// DataMark Technologies - Shop Module
// =============================================

const Shop = {
  products: [],
  filtered: [],
  activeCat: 'All',
  search: '',
  sortBy: 'default',
  maxPrice: 2200,
  wishlist: JSON.parse(localStorage.getItem('dm_wishlist') || '[]'),

  getImageUrl(product) {
    const categoryImages = {
      'Laptops': 'images/laptop.jpeg',
      'Smartphones': 'images/smart phone.jpeg',
      'Cameras': 'images/camera.jpeg',
      'Accessories': 'images/accesories collection.jpeg',
      'Web Hosting': 'images/web hosting.jpeg'
    };
    return product.image_url || product.image || categoryImages[product.category] || 'images/placeholder.svg';
  },

  async loadProducts() {
    const client = await getSupabase();
    const { data, error } = await client.from('products').select('*').eq('is_active', true);
    if (error) { console.error(error); return []; }
    this.products = data || [];
    return this.products;
  },

  filter() {
    this.filtered = this.products.filter(p => {
      const catOk = this.activeCat === 'All' || p.category === this.activeCat;
      const q = this.search.toLowerCase();
      const searchOk = !q || p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q);
      const priceOk = p.price <= this.maxPrice;
      return catOk && searchOk && priceOk;
    });
    if (this.sortBy === 'price-asc') this.filtered.sort((a, b) => a.price - b.price);
    if (this.sortBy === 'price-desc') this.filtered.sort((a, b) => b.price - a.price);
    if (this.sortBy === 'rating') this.filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (this.sortBy === 'newest') this.filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return this.filtered;
  },

  toggleWishlist(id) {
    if (this.wishlist.includes(id)) this.wishlist = this.wishlist.filter(x => x !== id);
    else this.wishlist.push(id);
    localStorage.setItem('dm_wishlist', JSON.stringify(this.wishlist));
    document.querySelectorAll(`[data-wish="${id}"]`).forEach(btn => {
      btn.classList.toggle('active', this.wishlist.includes(id));
    });
    showToast(this.wishlist.includes(id) ? 'Added to wishlist' : 'Removed from wishlist');
  },

  renderCard(p) {
    const inWish = this.wishlist.includes(p.id);
    const discount = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : null;
    const image = this.getImageUrl(p);
    return `
      <div class="product-card fade-in" data-id="${p.id}">
        <div class="product-card-img">
          ${discount ? `<span class="product-badge">-${discount}%</span>` : ''}
          ${p.tag ? `<span class="product-tag" style="top:${discount ? 34 : 10}px;left:10px">${p.tag}</span>` : ''}
          <img src="${image}" alt="${p.name}">
        </div>
        <div class="product-card-body">
          <p class="product-category">${p.category}</p>
          <p class="product-name">${p.name}</p>
          <p class="product-desc">${p.description || ''}</p>
          <div class="product-stars">${'★'.repeat(Math.round(p.rating || 4))}${'☆'.repeat(5 - Math.round(p.rating || 4))}</div>
          <div class="product-price">
            <span class="product-price-current">${formatPrice(p.price)}</span>
            ${p.old_price ? `<span class="product-price-old">${formatPrice(p.old_price)}</span>` : ''}
          </div>
        </div>
        <div class="product-card-footer">
          <button class="wish-btn ${inWish ? 'active' : ''}" data-wish="${p.id}" onclick="Shop.toggleWishlist(${p.id})">
            <img class="inline-icon" src="images/icon-heart.svg" alt="Wishlist">
          </button>
          <button class="btn btn-primary btn-sm" onclick="addToCart(${JSON.stringify(p).replace(/"/g, '&quot;')})">Add to Cart</button>
          <button class="btn btn-outline btn-sm" onclick="Shop.quickView(${p.id})">Quick View</button>
        </div>
      </div>`;
  },

  quickView(id) {
    const p = this.products.find(x => x.id === id);
    if (!p) return;
    const discount = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : null;
    const image = this.getImageUrl(p);
    document.getElementById('quickViewBody').innerHTML = `
      <div class="product-detail-grid" style="gap:20px">
        <div class="product-detail-img" style="height:220px;font-size:80px"><img src="${image}" alt="${p.name}"></div>
        <div class="product-detail-body">
          <p class="product-category">${p.category}</p>
          <h3 class="product-detail-title" style="font-size:18px">${p.name}</h3>
          <div class="product-stars" style="font-size:16px">${'★'.repeat(Math.round(p.rating || 4))}${'☆'.repeat(5 - Math.round(p.rating || 4))}</div>
          <div class="product-detail-price" style="font-size:22px">
            ${formatPrice(p.price)}
            ${p.old_price ? `<del>${formatPrice(p.old_price)}</del>` : ''}
            ${discount ? `<span class="badge badge-primary" style="font-size:12px;margin-left:8px">-${discount}%</span>` : ''}
          </div>
          <p style="font-size:13px;color:var(--gray)">${p.description || ''}</p>
          <div style="display:flex;gap:10px;margin-top:12px">
            <button class="btn btn-primary btn-block" onclick="addToCart(${JSON.stringify(p).replace(/"/g, '&quot;')});closeModal()">Add to Cart</button>
            <button class="btn btn-outline" onclick="Shop.toggleWishlist(${p.id})">
              <img class="inline-icon" src="images/icon-heart.svg" alt="Wishlist">
            </button>
          </div>
        </div>
      </div>`;
    document.getElementById('quickViewModal').classList.add('show');
  }
};

function closeModal() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('show'));
}
