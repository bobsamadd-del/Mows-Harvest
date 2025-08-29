(() => {
// IMPORTANT: Replace with your own Firebase project configuration.
// You can get this from the Firebase console for your web app.
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
  measurementId: "YOUR_MEASUREMENT_ID"
};

    // IMPORTANT: Replace this with the actual Firebase UID of the admin user.
    // After signing in with your Google account, you can find your UID in the Firebase console under Authentication > Users.
    const ADMIN_UID = "REPLACE_WITH_YOUR_ADMIN_FIREBASE_UID";

    // Firebase Initialization
    let app, db, storage, auth;
    try {
        app = firebase.initializeApp(firebaseConfig);
        db = firebase.firestore();
        storage = firebase.storage();
        auth = firebase.auth();
    } catch (e) {
        console.error("Firebase initialization failed. Please check your firebaseConfig keys.", e);
        document.body.innerHTML = `<div style="text-align: center; padding: 40px; font-family: sans-serif;"><h1>Website Configuration Error</h1><p>Could not connect to the database. Please ensure the Firebase configuration in <strong>script.js</strong> is correct.</p><p>This is a public-facing message. More details can be found in the browser console.</p></div>`;
        return;
    }

    let categories = { fruits:{en:'Fruits',ar:'فواكه'}, vegetables:{en:'Vegetables',ar:'خضروات'}, organic_fruits:{en:'Organic Fruits',ar:'فواكه عضوية'}, organic_vegetables:{en:'Organic Vegetables',ar:'خضروات عضوية'} };
    let subcategories = { fruits:{}, vegetables:{}, organic_fruits:{}, organic_vegetables:{} };
    let products = [];

    let cart = []; let currentLang = 'en'; let isEditor = false; let carouselInterval; let favorites = [];
    let currentProductForReview = null;

    const DOMElements = { body:document.body, langToggleBtn:document.getElementById('lang-toggle-btn'), signinBtn:document.getElementById('signin-btn-main'), cartBtn:document.getElementById('cart-btn-main'), reviewModal:document.getElementById('review-modal'), cartPanel:document.getElementById('cart-panel'), addReviewBtn:document.getElementById('add-review-btn'), categoriesContainer:document.getElementById('categories-container'), exoticsTrack:document.getElementById('exotics-carousel-track'), faqContainer:document.getElementById('faq-container'), cartItemsContainer:document.getElementById('cart-items-container'), cartBadge:document.getElementById('cart-badge'), searchBar:document.getElementById('search-bar'), aboutUsContent:document.getElementById('about-us-content'), aboutUsText:document.querySelector('#about-us-content p'), mainCatSelect:document.getElementById('main-category-select'), subCatSelect:document.getElementById('subcategory-select'), parentCatSelect:document.getElementById('parent-category-select'), shopHarvestBtn: document.getElementById('shop-the-harvest-btn'), categoriesSection: document.getElementById('categories-section'), discountFilter: document.getElementById('discount-filter'), localFilter: document.getElementById('local-filter'), categoryFilter: document.getElementById('category-filter'), subcategoryFilter: document.getElementById('subcategory-filter'), favoritesFilter: document.getElementById('favorites-filter'), paymentMethod: document.getElementById('payment-method-select'), cardDetailsForm: document.getElementById('card-details-form'), cardNumberInput: document.getElementById('card-number-input'), cardExpiryInput: document.getElementById('card-expiry-input'), cardCvcInput: document.getElementById('card-cvc-input'), cardError: document.getElementById('card-error'), checkoutBtn: document.querySelector('.cart-checkout-btn'), sortFilter: document.getElementById('sort-filter'), filterControls: document.querySelector('.filter-controls') };

    const startExoticsCarousel = () => {
      const track = DOMElements.exoticsTrack;
      if (!track || !track.firstElementChild) return;
      if (carouselInterval) clearInterval(carouselInterval);
      const animateStep = () => {
          if (!track.firstElementChild) return;
          const shift = track.firstElementChild.getBoundingClientRect().width;
          track.style.transition = 'transform 0.7s ease-in-out';
          track.style.transform = `translateX(-${shift}px)`;
          const onDone = () => {
              track.removeEventListener('transitionend', onDone);
              track.appendChild(track.firstElementChild);
              requestAnimationFrame(() => {
                  track.style.transition = 'none';
                  track.style.transform = 'translateX(0)';
              });
          };
          track.addEventListener('transitionend', onDone, { once: true });
      };
      carouselInterval = setInterval(animateStep, 3000);
    };

    const render = {
      mainCategories: () => {
        const openCategories = new Set();
        document.querySelectorAll('.category-accordion-header.active').forEach(el => { openCategories.add(el.closest('.category-wrapper').dataset.catKey); });
        let contentHTML = Object.keys(categories).map(catKey => `<div class="category-wrapper" data-cat-key="${catKey}"><div class="category-accordion-header ${openCategories.has(catKey) ? 'active' : ''}"><span data-lang-en="${categories[catKey].en}" data-lang-ar="${categories[catKey].ar}"></span><i class="fas fa-chevron-down"></i></div><div class="category-content" style="max-height: ${openCategories.has(catKey) ? '1000px' : '0'};">${openCategories.has(catKey) ? render.subcategories(catKey, true) : ''}</div></div>`).join('');
        const hasSubcategories = Object.values(subcategories).some(obj => Object.keys(obj).length > 0);
        if (products.length === 0 && !hasSubcategories) {
            const msg = isEditor ? `Your database is ready. Use the forms below to add your first subcategory and product!` : `Content is being updated. Please check back soon!`;
            const msgAr = isEditor ? `قاعدة بياناتك جاهزة. استخدم النماذج أدناه لإضافة فئتك الفرعية ومنتجك الأول!` : `يتم تحديث المحتوى. يرجى التحقق مرة أخرى قريبا!`;
            contentHTML = `<p data-lang-en="${msg}" data-lang-ar="${msgAr}" style="text-align:center; padding: 2rem; font-size: 1.1rem;"></p>`;
        }
        DOMElements.categoriesContainer.innerHTML = contentHTML;
        utils.updateTexts();
      },
      subcategories: (catKey, returnHtml = false) => {
        const subcatForMainCat = subcategories[catKey] || {};
        const subcategoriesHTML = `<div class="item-grid subcategory-grid">` + Object.keys(subcatForMainCat).map(subKey => {
            const sub = subcatForMainCat[subKey];
            return `<div class="subcategory-card" data-subcat-key="${sub.id}" data-cat-key="${catKey}"><button class="remove-subcategory-btn">&times;</button><img loading="lazy" src="${sub.image}" alt="${sub.en}"><div class="subcategory-name" data-lang-en="${sub.en}" data-lang-ar="${sub.ar}"></div></div>`
        }).join('') + `</div>`;
        if (returnHtml) return subcategoriesHTML;
        const contentDiv = document.querySelector(`.category-wrapper[data-cat-key="${catKey}"] .category-content`);
        if (contentDiv) contentDiv.innerHTML = subcategoriesHTML;
        utils.updateTexts();
      },
      productsBySubcategory: (contentDiv, catKey, subKey) => {
        let filteredProducts = products.filter(p => p.category === catKey && p.subcategory === subKey && (!p.isHidden || isEditor));
        let productsHTML = `<button class="back-btn" data-cat-key="${catKey}"><i class="fas fa-arrow-left"></i> Back</button><div class="item-grid">`;
        if (filteredProducts.length > 0) { productsHTML += filteredProducts.map(p => utils.createProductCardHTML(p)).join(''); } else { productsHTML += `<p data-lang-en="No products in this category yet." data-lang-ar="لا توجد منتجات في هذه الفئة بعد."></p>`; }
        productsHTML += `</div>`; contentDiv.innerHTML = productsHTML; contentDiv.querySelector('.back-btn').style.display = 'inline-block'; utils.updateTexts();
      },
      exotics: () => {
        let exoticProducts = products.filter(p => p.isExotic && !p.isHidden);
        if (exoticProducts.length > 0 && exoticProducts.length < 10) {
            const originalExotics = [...exoticProducts];
            while (exoticProducts.length < 10) { exoticProducts.push(...originalExotics); }
        }
        const trackHTML = exoticProducts.map(p => `<div class="carousel-item" data-id="${p.id}"><img loading="lazy" src="${p.image}" onerror="this.src='https://placehold.co/200x200/eee/333/png?text=Image+404';"><p data-lang-en="${p.name_en}" data-lang-ar="${p.name_ar}"></p></div>`).join('');
        DOMElements.exoticsTrack.innerHTML = trackHTML;
        utils.updateTexts();
        startExoticsCarousel();
      },
      faqs: () => { DOMElements.faqContainer.innerHTML = faqData.map(f => `<div class="faq-item"><div class="faq-question"><span data-lang-en="${f.q_en}" data-lang-ar="${f.q_ar}"></span><i class="fas fa-chevron-down"></i></div><div class="faq-answer"><p data-lang-en="${f.a_en}" data-lang-ar="${f.a_ar}"></p></div></div>`).join(''); utils.updateTexts(); },
      cart: () => {
        if (cart.length === 0) { DOMElements.cartItemsContainer.innerHTML = `<p class="cart-empty-msg" data-lang-en="Your cart is empty." data-lang-ar="سلتك فارغة."></p>`; }
        else {
            DOMElements.cartItemsContainer.innerHTML = cart.map((item, index) => {
                const p = products.find(prod => prod.id === item.id);
                if (!p) return '';
                const displayValue = item.unit === 'kg' ? `${item.value.toFixed(2)} kg` : `${item.value} pack(s)`;
                return `<div class="cart-item"><img loading="lazy" src="${p.image}" onerror="this.src='https://placehold.co/200x200/eee/333/png?text=404';"><div class="cart-item-details"><p><strong>${p['name_' + currentLang]}</strong></p><p>${displayValue}</p></div><i class="fas fa-trash-alt cart-item-remove" data-index="${index}"></i></div>`;
            }).join('');
        }
        DOMElements.cartBadge.textContent = cart.length;
        let total = cart.reduce((acc, item) => {
            const product = products.find(p => p.id === item.id);
            return acc + (product ? utils.getDiscountedPrice(product) * item.value : 0);
        }, 0);
        document.getElementById('cart-total-value').textContent = `USD ${total.toFixed(2)}`;
        utils.updateTexts();
      },
      editorFormCategories: () => {
        DOMElements.mainCatSelect.innerHTML = `<option value="">Select Category...</option>` + Object.keys(categories).map(k => `<option value="${k}">${categories[k][currentLang]}</option>`).join('');
        DOMElements.parentCatSelect.innerHTML = `<option value="">Select Parent Category...</option>` + Object.keys(categories).map(k => `<option value="${k}">${categories[k][currentLang]}</option>`).join('');
        const refreshSubcats = () => {
            const catKey = DOMElements.mainCatSelect.value;
            const subs = subcategories[catKey] || {};
            DOMElements.subCatSelect.innerHTML = `<option value="">Select Subcategory...</option>` + Object.keys(subs).map(sk => `<option value="${subs[sk].id}">${subs[sk][currentLang]}</option>`).join('');
        };
        refreshSubcats(); DOMElements.mainCatSelect.onchange = refreshSubcats;
      },
      searchResults: (filteredAndSortedProducts) => {
        const container = DOMElements.categoriesContainer;
        if (filteredAndSortedProducts.length === 0) {
            if (DOMElements.searchBar.value || DOMElements.categoryFilter.value !== 'all') {
                container.innerHTML = `<p data-lang-en="No products match your filters." data-lang-ar="لا توجد منتجات تطابق بحثك."></p>`;
                utils.updateTexts();
            }
            return;
        }
        const productsByCategory = filteredAndSortedProducts.reduce((acc, product) => {
            (acc[product.category] = acc[product.category] || []).push(product);
            return acc;
        }, {});
        container.innerHTML = Object.keys(productsByCategory).map(catKey => {
            const category = categories[catKey];
            const categoryProducts = productsByCategory[catKey];
            return `<div class="category-wrapper" data-cat-key="${catKey}"><div class="category-accordion-header active"><span data-lang-en="${category.en}" data-lang-ar="${category.ar}"></span><i class="fas fa-chevron-down" style="transform: rotate(180deg);"></i></div><div class="category-content" style="max-height: 10000px;"><div class="item-grid">${categoryProducts.map(p => utils.createProductCardHTML(p)).join('')}</div></div></div>`;
        }).join('');
        utils.updateTexts();
      },
      filters: () => {
        DOMElements.categoryFilter.innerHTML = `<option value="all" data-lang-en="All Categories" data-lang-ar="كل الفئات"></option>` + Object.keys(categories).map(key => `<option value="${key}">${categories[key][currentLang]}</option>`).join('');
        handlers.updateSubcategoryFilter();
        document.querySelectorAll('.custom-select-wrapper').forEach(utils.buildCustomSelect);
      }
    };

    const faqData = [ { q_en:'How fast do you deliver?', q_ar:'ما مدى سرعة التوصيل؟', a_en:'We aim to be quick. If we’re 30 minutes late, your order is free — we dislike waiting too.', a_ar:'نهدف إلى أن نكون سريعين. إذا تأخرنا 30 دقيقة، فطلبك مجاني — نحن لا نحب الانتظار أيضًا.' }, { q_en:'What are your delivery hours?', q_ar:'ما هي ساعات التوصيل؟', a_en:'7 AM – 9 PM, every day. Early birds and late cooks are both welcome.', a_ar:'7 صباحًا - 9 مساءً، כל יום. نرحب بالجميع في الصباح الباكر والمساء المتأخر.' }, { q_en:'Do you deliver outside Abu Dhabi?', q_ar:'هل توصلون خارج أبو ظبي؟', a_en:'Currently, we focus on delivering within Abu Dhabi to ensure the best service.', a_ar:'حالياً، نركز على التوصيل داخل أبو ظبي لضمان أفضل خدمة.' }, { q_en:'Is there a minimum order?', q_ar:'هل يوجد حد أدنى للطلب؟', a_en:'Even one apple. Cravings are valid.', a_ar:'حتى لو تفاحة واحدة. الرغبات مبررة.' }, { q_en:'Can I schedule delivery?', q_ar:'هل يمكنني جدولة التوصيل؟', a_en:'Yes — pick ASAP, tomorrow morning, or a custom time from the cart.', a_ar:'نعم — اختر التوصيل الفوري، أو صباح الغد، أو وقت مخصص من السلة.' }, { q_en:'Are prices the same as in-store?', q_ar:'هل الأسعار نفسها في المتجر؟', a_en:'Yes. No markup surprises.', a_ar:'نعم. لا توجد زيادات مفاجئة في الأسعار.' }, { q_en:'Which payment methods do you accept?', q_ar:'ما هي طرق الدفع التي تقبلونها؟', a_en:'Cash on delivery or card. (Online payments coming soon.)', a_ar:'الدفع عند الاستلام أو بالبطاقة. (الدفع عبر الإنترنت قريبًا).' }, { q_en:'Do you offer bulk discounts?', q_ar:'هل تقدمون خصومات على الكميات الكبيرة؟', a_en:'Yes — up to 20% on larger orders. Ask us in chat for details.', a_ar:'نعم — خصم يصل إلى 20% على الطلبات الكبيرة. اسألنا في المحادثة للتفاصيل.' }, { q_en:'How fresh is the produce?', q_ar:'ما مدى نضارة المنتجات؟', a_en:'Brought in daily. If it’s not fresh enough for our own kitchens, it doesn’t make the cut.', a_ar:'تصلنا يوميًا. إذا لم تكن طازجة بما يكفي لمطابخنا، فلن نبيعها.' }, { q_en:'Where do you source from?', q_ar:'من أين تستوردون المنتجات؟', a_en:'Trusted farms locally and abroad — picked for flavor first, not just looks.', a_ar:'من مزارع موثوقة محليًا وخارجيًا — نختارها بناءً على النكهة أولاً، وليس المظهر فقط.' }, { q_en:'Do you offer packaging options?', q_ar:'هل توفرون خيارات تغليف؟', a_en:'Choose packaged or unpackaged in the cart.', a_ar:'اختر مغلف أو غير مغلف في السلة.' }, { q_en:'Can I request ripeness?', q_ar:'هل يمكنني طلب درجة النضج؟', a_en:'Absolutely — use the ripeness slider or leave a note: green bananas today, smoothie-ready tomorrow.', a_ar:'بالتأكيد — استخدم شريط النضج أو اترك ملاحظة: موز أخضر اليوم، وجاهز للعصير غدًا.' }, { q_en:'Are the organic items certified?', q_ar:'هل المنتجات العضوية معتمدة؟', a_en:'Yes — organic items are certified and labeled in their product cards.', a_ar:'نعم — المنتجات العضوية معتمدة ومميزة في بطاقات المنتجات.' }, { q_en:'Organic vs regular — what’s the difference?', q_ar:'عضوي مقابل عادي — ما الفرق؟', a_en:'Organic avoids synthetic pesticides and follows strict standards. We stock premium quality across both.', a_ar:'العضوي يتجنب المبيدات الصناعية ويتبع معايير صارمة. نحن نقدم جودة ممتازة في كليهما.' }, { q_en:'Why can organic be pricier?', q_ar:'لماذا يمكن أن يكون العضوي أغلى؟', a_en:'Certification, careful farming, and smaller yields — your body notices the difference.', a_ar:'الشهادات، الزراعة الدقيقة، والمحاصيل الأقل — جسمك يلاحظ الفرق.' }, { q_en:'Can I edit or cancel my order?', q_ar:'هل يمكنني تعديل أو إلغاء طلبي؟', a_en:'Yes — use the cart before placing the order, or message us right after for quick changes.', a_ar:'نعم — استخدم السلة قبل إتمام الطلب، أو راسلنا فورًا لإجراء تغييرات سريعة.' }, { q_en:'How do you handle hygiene?', q_ar:'كيف تتعاملون مع النظافة؟', a_en:'Gloves, clean stations, and sealed packaging. Freshness without the fuss.', a_ar:'قفازات، محطات نظيفة، وتغليف محكم. نضارة بلا عناء.' }, { q_en:'Eco-friendly packaging?', q_ar:'هل التغليف صديق للبيئة؟', a_en:'In progress — we’re testing options that protect produce and the planet.', a_ar:'قيد التنفيذ — نحن نختبر خيارات تحمي المنتج والكوكب.' }, { q_en:'Can I tip the driver?', q_ar:'هل يمكنني إعطاء إكرامية للسائق؟', a_en:'Totally optional — and always appreciated. A friendly thank-you works too. 😊', a_ar:'اختياري تمامًا — ومقدر دائمًا. شكرًا وديًا يكفي أيضًا. 😊' } ];

    const utils = {
        updateTexts: () => { document.documentElement.lang = currentLang; document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr'; DOMElements.langToggleBtn.querySelector('span').textContent = currentLang === 'en' ? 'عربي' : 'English'; document.querySelectorAll('[data-lang-en]').forEach(el => { const key = `data-lang-${currentLang}`; if (el.hasAttribute(key)) { el.innerHTML = el.getAttribute(key); } }); document.querySelectorAll('[data-lang-en-placeholder]').forEach(el => { el.placeholder = el.getAttribute(`data-lang-${currentLang}-placeholder`); }); },
        toggleAccordion: (header, content) => { if (content.style.maxHeight && content.style.maxHeight !== '0px') { content.style.overflow = 'hidden'; content.style.maxHeight = null; header.classList.remove('active'); } else { header.classList.add('active'); content.style.maxHeight = `${content.scrollHeight}px`; } },
        resizeParentAccordion: (element) => { const parentContent = element.closest('.category-content'); if (parentContent && parentContent.style.maxHeight && parentContent.style.maxHeight !== '0px') { setTimeout(() => { parentContent.style.maxHeight = `${parentContent.scrollHeight}px`; }, 400); } },
        createProductCardHTML: (p) => {
            const price = +p.price;
            const discount = parseInt(p.discount, 10) || 0;
            const discountedPrice = price * (1 - discount / 100);
            const isFavorited = favorites.includes(p.id);
            const unitTextKey = p.unit === 'kg' ? 'كغ' : 'حزمة';
            return `
            <div class="product-card-container" data-id="${p.id}" data-hidden="${p.isHidden || false}">
                <div class="product-card">
                    <div class="card-face card-front">
                        <button class="favorite-btn ${isFavorited ? 'active' : ''}" aria-label="Add to favorites"><i class="fas fa-heart"></i></button>
                        <img loading="lazy" src="${p.image}" alt="${p.name_en}" onerror="this.src='https://placehold.co/200x200/eee/333/png?text=Image+404';">
                        <div class="product-card-details">
                            <h3 class="product-name" data-lang-en="${p.name_en}" data-lang-ar="${p.name_ar}"></h3>
                            <div class="product-price">
                                ${discount > 0 ? `<del>USD ${price.toFixed(2)}</del><br><span class="discounted-price">USD ${discountedPrice.toFixed(2)}</span> <span class="discount-badge">${discount}% OFF</span>` : `USD ${price.toFixed(2)}`}
                                <span data-lang-en="/ ${p.unit}" data-lang-ar="/ ${unitTextKey}"></span>
                            </div>
                            <p class="product-origin" data-lang-en="${p.country_en || ''}" data-lang-ar="${p.country_ar || ''}"></p>
                            <div class="product-controls">
                                ${p.unit === 'kg' ? `<div class="weight-control"><button class="weight-btn minus-btn">-</button><span class="weight-value">0.25 kg</span><button class="weight-btn plus-btn">+</button></div>` : `<div class="weight-control" style="height: 28px;"></div>`}
                                <button class="add-to-cart-btn" data-lang-en="Add" data-lang-ar="أضف"></button>
                            </div>
                        </div>
                        <div class="editor-controls">
                            <button class="editor-btn toggle-visibility-btn" data-lang-en="${p.isHidden ? 'Show' : 'Hide'}" data-lang-ar="${p.isHidden ? 'إظهار' : 'إخفاء'}"></button>
                            <div class="exotic-toggle-control"><label for="exotic-toggle-${p.id}" data-lang-en="Exotic" data-lang-ar="نادر"></label><input type="checkbox" class="exotic-toggle" id="exotic-toggle-${p.id}" ${p.isExotic ? 'checked' : ''}></div>
                            <button class="editor-btn remove remove-product-btn" data-lang-en="Remove" data-lang-ar="إزالة"></button>
                        </div>
                    </div>
                    <div class="card-face card-back">
                        <div class="card-back-section"><h4 data-lang-en="Origin" data-lang-ar="المصدر"></h4><p data-lang-en="${p.originInfo_en || 'N/A'}" data-lang-ar="${p.originInfo_ar || 'غير متوفر'}"></p></div>
                        <div class="card-back-section"><h4 data-lang-en="Tip" data-lang-ar="نصيحة"></h4><p data-lang-en="${p.funFact_en || 'N/A'}" data-lang-ar="${p.funFact_ar || 'غير متوفر'}"></p></div>
                        <button class="editor-btn add-review-for-product-btn" data-lang-en="Rate Product" data-lang-ar="تقييم المنتج">Rate Product</button>
                    </div>
                </div>
            </div>`;
        },
        getDiscountedPrice: (product) => { const price = +product.price; const discount = parseInt(product.discount, 10) || 0; return price * (1 - discount / 100); },
        validateCardDetails: (number, expiry, cvc) => {
            const num = number.replace(/\s/g, '');
            if (!/^\d{15,16}$/.test(num)) return 'Invalid card number.';
            if (!/^\d{2}\s\/\s\d{2}$/.test(expiry)) return 'Invalid expiry date format (MM / YY).';
            const [month, year] = expiry.split(' / ');
            const expDate = new Date(`20${year}`, month - 1);
            const today = new Date();
            const lastDayOfCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
            if (expDate < lastDayOfCurrentMonth) return 'Card has expired.';
            if (!/^\d{3,4}$/.test(cvc)) return 'Invalid CVC.';
            return true;
        },
        buildCustomSelect: (wrapper) => {
            const select = wrapper.querySelector('.original-select');
            const oldCustomSelect = wrapper.querySelector('.custom-select');
            if (oldCustomSelect) oldCustomSelect.remove();
            const options = [...select.options];
            const selectedOption = select.options[select.selectedIndex] || select.options[0];
            const customSelectHTML = `<div class="custom-select ${select.disabled ? 'disabled' : ''}"><div class="custom-select-trigger"><span data-lang-en="${selectedOption.dataset.langEn || selectedOption.text}" data-lang-ar="${selectedOption.dataset.langAr || selectedOption.text}">${selectedOption.text}</span><i class="fas fa-chevron-down arrow"></i></div><div class="custom-options">${options.map(option => `<div class="custom-option ${option.selected ? 'selected' : ''}" data-value="${option.value}" data-lang-en="${option.dataset.langEn || option.text}" data-lang-ar="${option.dataset.langAr || option.text}">${option.text}</div>`).join('')}</div></div>`;
            wrapper.insertAdjacentHTML('beforeend', customSelectHTML);
            utils.updateTexts();
        }
    };

    const handlers = {
      delegatedClickHandler: (e) => {
        const target = e.target;
        if (isEditor && target.matches('.remove-subcategory-btn')) {
            const subcatCard = target.closest('.subcategory-card');
            const { catKey, subcatKey } = subcatCard.dataset;
            const subcat = subcategories[catKey][subcatKey];
            if (subcat && confirm(`Are you sure you want to delete the "${subcat[currentLang]}" subcategory?`)) {
                 db.collection('subcategories').doc(subcatKey).delete().then(() => { console.log("Subcategory deleted from Firestore"); }).catch(error => console.error("Error removing subcategory: ", error));
            }
            return;
        }
        const categoryHeader = target.closest('.category-accordion-header');
        if (categoryHeader) {
            const wrapper = categoryHeader.closest('.category-wrapper');
            const content = wrapper.querySelector('.category-content');
            const catKey = wrapper.dataset.catKey;
            if (!categoryHeader.classList.contains('active')) { render.subcategories(catKey); }
            utils.toggleAccordion(categoryHeader, content);
            return;
        }
        const subcatCard = target.closest('.subcategory-card');
        if (subcatCard) {
            const contentDiv = subcatCard.closest('.category-content');
            const { catKey, subcatKey } = subcatCard.dataset;
            render.productsBySubcategory(contentDiv, catKey, subcatKey);
            utils.resizeParentAccordion(contentDiv);
            return;
        }
        const backBtn = target.closest('.back-btn');
        if (backBtn) {
            const contentDiv = backBtn.closest('.category-content');
            const { catKey } = backBtn.dataset;
            render.subcategories(catKey);
            utils.resizeParentAccordion(contentDiv);
            return;
        }
        const cardContainer = target.closest('.product-card-container');
        if (cardContainer) {
            const productId = cardContainer.dataset.id;
            const product = products.find(p => p.id === productId);
            if (target.matches('.add-review-for-product-btn')) {
                currentProductForReview = productId;
                DOMElements.reviewModal.classList.add('active');
                return;
            }
            if (isEditor) {
                if (target.matches('.remove-product-btn')) { if (product && confirm(`Are you sure you want to permanently delete "${product['name_' + currentLang]}"?`)) { db.collection('products').doc(productId).delete().catch(error => console.error("Error removing product: ", error)); } return; }
                if (target.matches('.toggle-visibility-btn')) { if (product) { const newHiddenState = !product.isHidden; db.collection('products').doc(productId).update({ isHidden: newHiddenState }); } return; }
                if (target.matches('.exotic-toggle')) { if (product) { db.collection('products').doc(productId).update({ isExotic: target.checked }); } }
            }
            if (target.closest('.add-to-cart-btn, .weight-control, .favorite-btn')) {
                if (target.matches('.minus-btn')) { const weightValueEl = cardContainer.querySelector('.weight-value'); let w = parseFloat(weightValueEl.textContent); w = Math.max(0.25, w - 0.25); weightValueEl.textContent = `${w.toFixed(2)} kg`; }
                else if (target.matches('.plus-btn')) { const weightValueEl = cardContainer.querySelector('.weight-value'); let w = parseFloat(weightValueEl.textContent); weightValueEl.textContent = `${(w + 0.25).toFixed(2)} kg`; }
                else if (target.matches('.add-to-cart-btn')) {
                    const existingItem = cart.find(item => item.id === product.id && item.unit === product.unit);
                    let value = product.unit === 'kg' ? parseFloat(cardContainer.querySelector('.weight-value').textContent) : 1;
                    if (existingItem) { existingItem.value += value; }
                    else { cart.push({ id: product.id, unit: product.unit, value: value }); }
                    handlers.saveCart();
                    render.cart();
                }
                else if (target.closest('.favorite-btn')) { handlers.toggleFavorite(productId); }
                return;
            }
            cardContainer.querySelector('.product-card').classList.toggle('is-flipped');
        }
      },
      signInWithGoogle: async () => { const provider = new firebase.auth.GoogleAuthProvider(); try { await auth.signInWithPopup(provider); } catch (error) { console.error("Google Sign-in Error:", error); alert("Google Sign-in failed. Please check the console for details."); } },
      handleAuthClick: () => { if (auth.currentUser) { auth.signOut(); } else { handlers.signInWithGoogle(); } },
      shopTheHarvest: () => { DOMElements.categoriesSection.scrollIntoView({ behavior: 'smooth' }); setTimeout(() => { document.querySelectorAll('.category-accordion-header:not(.active)').forEach(header => { header.click(); }); }, 500); },
      scrollToProduct: (e) => {
        const carouselItem = e.target.closest('.carousel-item');
        if (!carouselItem) return;
        const productId = carouselItem.dataset.id; // Product ID is a string from firestore
        const product = products.find(p => p.id === productId);
        if (!product) return;
        DOMElements.categoriesSection.scrollIntoView({ behavior: 'smooth' });
        setTimeout(() => {
            const catWrapper = document.querySelector(`.category-wrapper[data-cat-key="${product.category}"]`);
            if (!catWrapper) return;
            const header = catWrapper.querySelector('.category-accordion-header');
            if (!header.classList.contains('active')) { header.click(); }
            setTimeout(() => {
                const subcatCard = catWrapper.querySelector(`.subcategory-card[data-subcat-key="${product.subcategory}"]`);
                if (subcatCard) { subcatCard.click(); }
                setTimeout(() => {
                    const productCard = catWrapper.querySelector(`.product-card-container[data-id="${product.id}"] .product-card`);
                    if (productCard) { productCard.scrollIntoView({ behavior: 'smooth', block: 'center' }); productCard.classList.add('highlight'); setTimeout(() => productCard.classList.remove('highlight'), 2500); }
                }, 550);
            }, 550);
        }, 500);
      },
      toggleLanguage: () => { currentLang = currentLang === 'en' ? 'ar' : 'en'; render.filters(); handlers.applyFiltersAndRender(); render.faqs(); render.cart(); render.editorFormCategories(); utils.updateTexts(); },
      faqToggle: e => { const q = e.target.closest('.faq-question'); if (q) utils.toggleAccordion(q, q.nextElementSibling); },
      aboutUsToggle: e => { utils.toggleAccordion(e.currentTarget, DOMElements.aboutUsContent); },
      submitReview: async (e) => {
        e.preventDefault();
        if (!currentProductForReview) return;
        if (!auth.currentUser) { alert("Please sign in to leave a review."); return; }
        const form = e.target;
        const rating = form.rating.value;
        const text = form.querySelector('textarea').value;
        if (!rating) { alert("Please select a star rating."); return; }
        const feedbackEl = document.getElementById('review-feedback');
        feedbackEl.style.display = 'block';
        try {
            await db.collection('products').doc(currentProductForReview).collection('reviews').add({ rating: parseInt(rating, 10), text: text, userId: auth.currentUser.uid, userName: auth.currentUser.displayName || 'Anonymous', createdAt: firebase.firestore.FieldValue.serverTimestamp() });
            feedbackEl.textContent = "Thank you for your review!";
            setTimeout(() => { DOMElements.reviewModal.classList.remove('active'); form.reset(); feedbackEl.style.display = 'none'; currentProductForReview = null; }, 2000);
        } catch (error) { console.error("Error submitting review:", error); feedbackEl.textContent = "Error submitting review."; }
      },
      submitAddProduct: async (e) => {
        e.preventDefault();
        const form = e.target; const submitBtn = form.querySelector('button[type="submit"]'); submitBtn.disabled = true;
        const feedbackEl = document.getElementById('add-product-feedback'); feedbackEl.textContent = 'Uploading...';
        const fd = new FormData(form); const imageFile = fd.get('image');
        try {
            const imageUrl = await handlers.uploadImage(imageFile, 'products');
            const productData = { name_en: fd.get('name_en'), name_ar: fd.get('name_ar'), country_en: fd.get('country_en'), country_ar: fd.get('country_ar'), price: parseFloat(fd.get('price')), unit: fd.get('unit'), discount: parseInt(fd.get('discount'), 10) || 0, category: fd.get('category'), subcategory: fd.get('subcategory'), originInfo_en: fd.get('originInfo_en'), originInfo_ar: fd.get('originInfo_ar'), funFact_en: fd.get('funFact_en'), funFact_ar: fd.get('funFact_ar'), image: imageUrl, isHidden: false, isExotic: false };
            await db.collection('products').add(productData);
            feedbackEl.textContent = `"${productData.name_en}" added!`; form.reset();
        } catch (error) { console.error("Error adding product:", error); feedbackEl.textContent = 'Error adding product.'; }
        finally { submitBtn.disabled = false; setTimeout(() => { feedbackEl.textContent = ''; }, 3000); }
      },
      submitAddSubcategory: async (e) => {
        e.preventDefault();
        const form = e.target; const submitBtn = form.querySelector('button[type="submit"]'); submitBtn.disabled = true;
        const feedbackEl = document.getElementById('add-subcategory-feedback'); feedbackEl.textContent = 'Uploading...';
        const fd = new FormData(e.target); const imageFile = fd.get('image');
        try {
            const imageUrl = await handlers.uploadImage(imageFile, 'subcategories');
            const subcatData = { parent_category: fd.get('parent_category'), en: fd.get('name_en'), ar: fd.get('name_ar'), image: imageUrl };
            await db.collection('subcategories').add(subcatData);
            feedbackEl.textContent = `Subcategory "${subcatData.en}" added!`; form.reset();
        } catch (error) { console.error("Error adding subcategory: ", error); feedbackEl.textContent = 'Error adding subcategory.'; }
        finally { submitBtn.disabled = false; setTimeout(() => { feedbackEl.textContent = ''; }, 3000); }
      },
      uploadImage: async (file, path) => { if (!file || file.size === 0) throw new Error("No file provided for upload."); const storageRef = storage.ref(`${path}/${Date.now()}_${file.name}`); const snapshot = await storageRef.put(file); return await snapshot.ref.getDownloadURL(); },
      loadDataFromFirebase: () => {
        if (!db) { return; }
        db.collection('subcategories').onSnapshot(snapshot => {
            const allSubcategories = { fruits:{}, vegetables:{}, organic_fruits:{}, organic_vegetables:{} };
            snapshot.forEach(doc => { const data = doc.data(); const parentCat = data.parent_category; if (allSubcategories[parentCat]) { allSubcategories[parentCat][doc.id] = { id: doc.id, ...data }; } });
            subcategories = allSubcategories; subcategories.organic_fruits = { ...subcategories.fruits }; subcategories.organic_vegetables = { ...subcategories.vegetables };
            handlers.applyFiltersAndRender(); render.editorFormCategories();
        }, error => { console.error("Error loading subcategories:", error); DOMElements.categoriesContainer.innerHTML = '<h1>Loading Error</h1><p>Could not load subcategories. Check browser console and Firebase security rules.</p>'; });
        db.collection('products').onSnapshot(snapshot => {
            products = []; snapshot.forEach(doc => { products.push({ id: doc.id, ...doc.data() }); });
            handlers.applyFiltersAndRender(); render.exotics();
        }, error => { console.error("Error loading products:", error); DOMElements.categoriesContainer.innerHTML = '<h1>Loading Error</h1><p>Could not load products. Check browser console and Firebase security rules.</p>'; });
      },
      applyFiltersAndRender: () => {
        const searchText = DOMElements.searchBar.value.toLowerCase().trim(); const discountOnly = DOMElements.discountFilter.checked; const localOnly = DOMElements.localFilter.checked; const favoritesOnly = DOMElements.favoritesFilter.checked; const selectedCategory = DOMElements.categoryFilter.value; const selectedSubcategory = DOMElements.subcategoryFilter.value; const sortBy = DOMElements.sortFilter.value;
        if (searchText === '' && !discountOnly && !localOnly && !favoritesOnly && selectedCategory === 'all' && sortBy === 'default') { render.mainCategories(); return; }
        let filteredProducts = products.filter(p => {
            if (!isEditor && p.isHidden) return false;
            const categoryNameEn = (categories[p.category]?.en || '').toLowerCase(); const subCategoryNameEn = (subcategories[p.category]?.[p.subcategory]?.en || '').toLowerCase(); const categoryNameAr = (categories[p.category]?.ar || ''); const subCategoryNameAr = (subcategories[p.category]?.[p.subcategory]?.ar || '');
            const matchesText = searchText === '' || p.name_en.toLowerCase().includes(searchText) || p.name_ar.includes(searchText) || categoryNameEn.includes(searchText) || subCategoryNameEn.includes(searchText) || categoryNameAr.includes(searchText) || subCategoryNameAr.includes(searchText);
            const matchesDiscount = !discountOnly || p.discount > 0; const matchesLocal = !localOnly || p.country_en === 'Local'; const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory; const matchesSubcategory = selectedSubcategory === 'all' || p.subcategory === selectedSubcategory; const matchesFavorites = !favoritesOnly || favorites.includes(p.id);
            return matchesText && matchesDiscount && matchesLocal && matchesCategory && matchesSubcategory && matchesFavorites;
        });
        if (sortBy === 'price-asc') { filteredProducts.sort((a, b) => utils.getDiscountedPrice(a) - utils.getDiscountedPrice(b)); } else if (sortBy === 'price-desc') { filteredProducts.sort((a, b) => utils.getDiscountedPrice(b) - utils.getDiscountedPrice(a)); }
        render.searchResults(filteredProducts);
      },
      updateSubcategoryFilter: () => {
        const selectedCategory = DOMElements.categoryFilter.value; const subcatFilter = DOMElements.subcategoryFilter;
        subcatFilter.innerHTML = `<option value="all" data-lang-en="All Subcategories" data-lang-ar="كل الفئات الفرعية"></option>`;
        if (selectedCategory === 'all') { subcatFilter.disabled = true; }
        else { subcatFilter.disabled = false; const subs = subcategories[selectedCategory] || {}; subcatFilter.innerHTML += Object.keys(subs).map(key => `<option value="${subs[key].id}">${subs[key][currentLang]}</option>`).join(''); }
        utils.buildCustomSelect(subcatFilter.parentElement);
      },
      loadGuestFavorites: () => { const stored = localStorage.getItem('alRashidiMarketFavorites'); if (stored) { favorites = JSON.parse(stored); } },
      saveGuestFavorites: () => { localStorage.setItem('alRashidiMarketFavorites', JSON.stringify(favorites)); },
      loadUserSpecificData: async (uid) => {
          try {
              const userDoc = await db.collection('users').doc(uid).get();
              if (userDoc.exists) { favorites = userDoc.data().favorites || []; } else { favorites = []; }
              const cartDoc = await db.collection('carts').doc(uid).get();
              if (cartDoc.exists) { cart = cartDoc.data().items || []; } else { cart = []; }
          } catch (error) { console.error("Error loading user data:", error); favorites = []; cart = []; }
          render.cart(); handlers.applyFiltersAndRender();
      },
      loadGuestData: () => {
          handlers.loadGuestFavorites();
          const guestCart = localStorage.getItem('alRashidiMarketGuestCart');
          if(guestCart) { cart = JSON.parse(guestCart); } else { cart = []; }
          render.cart(); handlers.applyFiltersAndRender();
      },
      toggleFavorite: (productId) => {
        const button = document.querySelector(`.product-card-container[data-id="${productId}"] .favorite-btn`);
        const index = favorites.indexOf(productId);
        if (index > -1) { favorites.splice(index, 1); if (button) button.classList.remove('active'); }
        else { favorites.push(productId); if (button) button.classList.add('active'); }
        if (auth.currentUser) { db.collection('users').doc(auth.currentUser.uid).set({ favorites: favorites }, { merge: true }); }
        else { handlers.saveGuestFavorites(); }
        if (DOMElements.favoritesFilter.checked) { handlers.applyFiltersAndRender(); }
      },
      saveCart: () => {
          if (auth.currentUser) { db.collection('carts').doc(auth.currentUser.uid).set({ items: cart }); }
          else { localStorage.setItem('alRashidiMarketGuestCart', JSON.stringify(cart)); }
      },
      handleCheckout: () => {
        if(cart.length === 0) { alert("Your cart is empty!"); return; }
        if (DOMElements.paymentMethod.value === 'card') {
            const { value: number } = DOMElements.cardNumberInput; const { value: expiry } = DOMElements.cardExpiryInput; const { value: cvc } = DOMElements.cardCvcInput;
            const validationResult = utils.validateCardDetails(number, expiry, cvc);
            if (validationResult !== true) { DOMElements.cardError.textContent = validationResult; DOMElements.cardError.style.display = 'block'; return; }
        }
        DOMElements.cardError.style.display = 'none';
        alert("Thank you for your order! (Demo)");
        cart = []; handlers.saveCart(); render.cart();
        DOMElements.cartPanel.classList.remove('active');
      },
      formatCardNumber: (e) => {
          const input = e.target; const value = input.value.replace(/\D/g, ''); const groups = value.match(/.{1,4}/g) || []; input.value = groups.join(' ');
          document.querySelectorAll('.card-icon').forEach(i => i.classList.remove('active'));
          if (value.startsWith('4')) document.getElementById('visa-icon').classList.add('active');
          else if (value.startsWith('5')) document.getElementById('mastercard-icon').classList.add('active');
          else if (value.startsWith('3')) document.getElementById('amex-icon').classList.add('active');
      },
      formatExpiryDate: (e) => { const input = e.target; let value = input.value.replace(/\D/g, ''); if (value.length > 2) { value = `${value.slice(0, 2)} / ${value.slice(2, 4)}`; } input.value = value; }
    };

    function initializeApp() {
        if (!app) return;
        auth.onAuthStateChanged(async (user) => {
            isEditor = user && user.uid === ADMIN_UID;
            document.body.classList.toggle('editor-mode', isEditor);
            if (user) {
                DOMElements.signinBtn.setAttribute('data-lang-en', 'Sign out'); DOMElements.signinBtn.setAttribute('data-lang-ar', 'خروج');
                await handlers.loadUserSpecificData(user.uid);
            } else {
                DOMElements.signinBtn.setAttribute('data-lang-en', 'Sign in'); DOMElements.signinBtn.setAttribute('data-lang-ar', 'تسجيل الدخول');
                handlers.loadGuestData();
            }
            handlers.loadDataFromFirebase();
            utils.updateTexts();
        });

        render.faqs();
        render.filters();

        // Attach all event listeners
        DOMElements.categoriesContainer.addEventListener('click', handlers.delegatedClickHandler);
        DOMElements.faqContainer.addEventListener('click', handlers.faqToggle);
        document.getElementById('about-us-toggle').addEventListener('click', handlers.aboutUsToggle);
        DOMElements.langToggleBtn.addEventListener('click', handlers.toggleLanguage);
        DOMElements.cartBtn.addEventListener('click', () => DOMElements.cartPanel.classList.add('active'));
        DOMElements.addReviewBtn.addEventListener('click', () => alert("To leave a review, please go to a specific product, flip its card, and click 'Rate Product'."));
        DOMElements.signinBtn.addEventListener('click', handlers.handleAuthClick);
        DOMElements.shopHarvestBtn.addEventListener('click', handlers.shopTheHarvest);
        DOMElements.exoticsTrack.addEventListener('click', handlers.scrollToProduct);
        DOMElements.searchBar.addEventListener('input', handlers.applyFiltersAndRender);
        DOMElements.discountFilter.addEventListener('change', handlers.applyFiltersAndRender);
        DOMElements.localFilter.addEventListener('change', handlers.applyFiltersAndRender);
        DOMElements.favoritesFilter.addEventListener('change', handlers.applyFiltersAndRender);
        DOMElements.sortFilter.addEventListener('change', handlers.applyFiltersAndRender);
        DOMElements.categoryFilter.addEventListener('change', () => { handlers.updateSubcategoryFilter(); handlers.applyFiltersAndRender(); });
        DOMElements.subcategoryFilter.addEventListener('change', handlers.applyFiltersAndRender);
        DOMElements.paymentMethod.addEventListener('change', e => DOMElements.cardDetailsForm.style.display = e.target.value === 'card' ? 'grid' : 'none');
        DOMElements.cardNumberInput.addEventListener('input', handlers.formatCardNumber);
        DOMElements.cardExpiryInput.addEventListener('input', handlers.formatExpiryDate);
        DOMElements.checkoutBtn.addEventListener('click', handlers.handleCheckout);
        document.querySelectorAll('.close-modal, .close-cart').forEach(btn => btn.addEventListener('click', () => { DOMElements.reviewModal.classList.remove('active'); DOMElements.cartPanel.classList.remove('active'); }));
        document.getElementById('review-form').addEventListener('submit', handlers.submitReview);
        document.getElementById('add-product-form').addEventListener('submit', handlers.submitAddProduct);
        document.getElementById('add-subcategory-form').addEventListener('submit', handlers.submitAddSubcategory);
        DOMElements.cartItemsContainer.addEventListener('click', e => { if (e.target.matches('.cart-item-remove')) { cart.splice(parseInt(e.target.dataset.index), 1); handlers.saveCart(); render.cart(); } });
        DOMElements.filterControls.addEventListener('click', e => {
            const trigger = e.target.closest('.custom-select-trigger');
            if (trigger) { const customSelect = trigger.closest('.custom-select'); const wasOpen = customSelect.classList.contains('open'); document.querySelectorAll('.custom-select.open').forEach(sel => sel.classList.remove('open')); if (!wasOpen) { customSelect.classList.add('open'); } }
            const option = e.target.closest('.custom-option');
            if (option) { const wrapper = option.closest('.custom-select-wrapper'); const originalSelect = wrapper.querySelector('.original-select'); originalSelect.value = option.dataset.value; originalSelect.dispatchEvent(new Event('change')); utils.buildCustomSelect(wrapper); wrapper.querySelector('.custom-select').classList.remove('open'); }
        });
        window.addEventListener('click', e => { if (!e.target.closest('.custom-select-wrapper')) { document.querySelectorAll('.custom-select.open').forEach(sel => sel.classList.remove('open')); } });
    }

    DOMElements.aboutUsText.innerHTML = `Serving quality since 1985, Al Rashidi Market believes that fresh, high-quality produce is the cornerstone of a healthy and happy life. Located in the heart of Beirut, our mission is to bring the farm's bounty directly to your table with unparalleled speed and convenience. We meticulously source our fruits and vegetables from trusted local farms, prioritizing flavor and freshness above all else. Whether it's a single apple to satisfy a craving or a bulk order for your family, we guarantee that if we're more than 30 minutes late, your order is on us. Because we believe great food shouldn't have to wait.`;
    DOMElements.aboutUsText.setAttribute('data-lang-ar', `نقدم الجودة منذ عام ١٩٨٥، وفي سوق الرشيدي نؤمن بأن المنتجات الطازجة وعالية الجودة هي حجر الزاوية لحياة صحية وسعيدة. يقع متجرنا في قلب بيروت، ومهمتنا هي جلب خيرات المزرعة مباشرة إلى مائدتك بسرعة وسهولة لا مثيل لهما. نحن نختار فواكهنا وخضرواتنا بعناية فائقة من مزارع محلية موثوقة، مع إعطاء الأولوية للنكهة والطزاجة قبل كل شيء. سواء كان طلبك تفاحة واحدة لإشباع رغبة بسيطة أو طلبية كبيرة لعائلتك، فإننا نضمن لك أنه إذا تأخرنا أكثر من 30 دقيقة، فطلبك على حسابنا. لأننا نؤمن بأن الطعام الرائع لا يجب أن ينتظر.`);

    initializeApp();

  })();
