/* Ekran & Cerceve v2.15.6. Compact display; stock writes stay in app.js. */
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const text = (tr, ar) => currentLanguage === 'ar' ? ar : tr;
  let editMembers = [], returnFocus = null;
  const keyFor = item => {
    const code = cleanBarcode(item.barcode);
    return code ? JSON.stringify([String(item.product_type || ''), code]) : 'id:' + String(item.id);
  };
  const membersFor = item => {
    const key = keyFor(item);
    return allItems.filter(row => keyFor(row) === key).sort((a,b) =>
      String(a.box_no || '').localeCompare(String(b.box_no || ''),'tr',{numeric:true}) ||
      String(a.shelf_location || '').localeCompare(String(b.shelf_location || ''),'tr',{numeric:true}));
  };
  const totalFor = members => members.reduce((sum,item) => sum + itemTotal(item),0);
  const locationText = item => `${t('box')}: ${item.box_no || '—'} · ${t('shelf')}: ${item.shelf_location || '—'}`;

  function renderItems(list, emptyKey) {
    const allGroups = new Map();
    for (const item of allItems) {
      const key = keyFor(item);
      if (!allGroups.has(key)) allGroups.set(key,[]);
      allGroups.get(key).push(item);
    }
    const shown = new Set(), cards = [];
    for (const item of list) {
      const key = keyFor(item);
      if (shown.has(key)) continue;
      shown.add(key);
      const members = allGroups.get(key) || [item];
      const total = totalFor(members);
      const image = members.find(row => row.image_url)?.image_url || '';
      const h = escapeHtml, id = h(item.id);
      const name = item.product_name || text('İsimsiz Ürün','منتج بدون اسم');
      const vehicle = [item.vehicle_brand,item.vehicle_model].filter(Boolean).join(' ');
      const variant = [item.vehicle_year,item.screen_inch ? `${item.screen_inch}\"` : ''].filter(Boolean).join(' · ');
      const media = [item.media_brand,item.ram ? `${item.ram} RAM` : '',item.storage].filter(Boolean).join(' · ');
      const photo = image
        ? `<button type="button" class="compactPhoto" data-action="view-image" data-image-url="${h(image)}" aria-label="${h(text('Ürün resmini büyüt','تكبير صورة المنتج'))}"><img src="${h(image)}" alt="" loading="lazy"></button>`
        : '<div class="compactPhoto emptyPhoto" aria-hidden="true">📷</div>';
      cards.push(`<article class="compactProduct ${total > 0 ? 'hasStock' : 'noStock'}" data-compact-product="${id}">
        <div class="compactHeading">${photo}<h3>${h(name)}</h3>${canUseTab('urun') ? `<button type="button" class="compactGear" data-action="compact-edit" data-id="${id}" aria-label="${h(t('edit') + ': ' + name)}" title="${h(t('edit'))}">⚙</button>` : ''}</div>
        <div class="compactType">${h(productTypeDisplayLabel(item.product_type))}</div>
        ${vehicle ? `<div class="compactVehicle">${h(vehicle)}</div>` : ''}
        ${variant ? `<div class="compactVariant">${h(variant)}</div>` : ''}
        ${media ? `<div class="compactVariant">${h(media)}</div>` : ''}
        <div class="compactBottom"><div class="compactTotal"><span>${h(text('Toplam stok','إجمالي المخزون'))}</span><b>${total.toLocaleString(currentLanguage === 'ar' ? 'ar' : 'tr-TR')}</b></div>
        ${members.length > 1 ? `<div class="compactLocationCount">${h(t('locationCount',{count:members.length}))}</div>` : ''}
        <div class="compactActions"><button type="button" class="stockIn" data-action="compact-in" data-id="${id}">${h(text('Giriş','إدخال'))}</button><button type="button" class="stockOut" data-action="compact-out" data-id="${id}" ${total > 0 ? '' : 'disabled'}>${h(text('Çıkış','إخراج'))}</button></div></div>
      </article>`);
    }
    return cards.join('') || `<p class="muted compactEmpty">${escapeHtml(t(emptyKey))}</p>`;
  }

  function syncOperation(item) {
    const members = membersFor(item);
    const selector = byId('compactOperationLocation');
    selector.innerHTML = members.map(row => `<option value="${escapeHtml(row.id)}">${escapeHtml(locationText(row))} · ${t('total')}: ${itemTotal(row)}</option>`).join('');
    selector.value = String(item.id);
    byId('compactOperationLocationWrap').classList.toggle('hidden',members.length < 2);
    byId('operationProductInfo').textContent = [item.product_name || '—',item.barcode ? `${text('Barkod','الباركود')}: ${item.barcode}` : '',locationText(item)].filter(Boolean).join(' · ');
    if (members.length > 1) byId('operationCurrentStock').innerHTML += `<span class="badge compactGroupTotal">${escapeHtml(text('Tüm konumlar','جميع المواقع'))}: ${totalFor(members)}</span>`;
    if (Number(byId('operationDirection').value) < 0 && item.product_type === 'cerceve' && Number(item.socket_quantity || 0) < 1 && Number(item.no_socket_quantity || 0) > 0) {
      byId('operationFrameType').value = 'no_socket_quantity';
    }
  }

  function openOperation(id,direction) {
    if (!canUseTab('islem')) return toast(t('noPermission'));
    const item = findItem(id);
    if (!item) return toast(t('noRecord'));
    const members = membersFor(item);
    const selected = direction < 0 && itemTotal(item) < 1 ? members.find(row=>itemTotal(row)>0) || item : item;
    openOperationModal(selected.id,direction);
  }

  function openEdit(id) {
    if (!canUseTab('urun')) return toast(t('noPermission'));
    if (!currentPersonnelName) return openPersonnelModal(false);
    const item = findItem(id);
    if (!item) return;
    editMembers = membersFor(item);
    if (editMembers.length < 2) return openEditModal(item.id);
    returnFocus = document.activeElement;
    byId('compactEditLocationTitle').textContent = t('locationSelectTitle');
    byId('compactEditLocationName').textContent = item.product_name || '';
    byId('compactEditLocations').innerHTML = editMembers.map(row=>`<button type="button" data-compact-edit-location="${escapeHtml(row.id)}"><strong>${escapeHtml(locationText(row))}</strong><span>${escapeHtml(text('Toplam stok','إجمالي المخزون'))}: ${itemTotal(row)}</span></button>`).join('');
    byId('compactEditLocationModal').classList.remove('hidden');
    document.body.classList.add('compactLocationOpen');
    byId('compactEditLocations').querySelector('button')?.focus();
  }

  function closeEditLocations() {
    byId('compactEditLocationModal').classList.add('hidden');
    document.body.classList.remove('compactLocationOpen');
    editMembers = [];
    if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
    returnFocus = null;
  }

  function localize() {
    byId('btnBarcodeFind')?.setAttribute('aria-label',t('findProduct'));
    byId('btnBarcodeFind')?.setAttribute('title',t('findProduct'));
    byId('btnBarcodeCamera')?.setAttribute('aria-label',t('scanCamera'));
    byId('btnBarcodeCamera')?.setAttribute('title',t('scanCamera'));
    byId('btnCloseCompactEditLocations')?.setAttribute('aria-label',t('cancel'));
    byId('compactOperationLocation')?.setAttribute('aria-label',t('locationSelectTitle'));
  }

  function init() {
    localize();
    byId('compactOperationLocation').addEventListener('change',event=>{
      const current = findItem(byId('operationItemId').value);
      const next = findItem(event.target.value);
      if (!current || !next || keyFor(current) !== keyFor(next) || !canUseTab('islem')) return;
      openOperationModal(next.id,Number(byId('operationDirection').value));
    });
    byId('btnCloseCompactEditLocations').addEventListener('click',closeEditLocations);
    byId('compactEditLocationModal').addEventListener('click',event=>{
      if (event.target.id === 'compactEditLocationModal') return closeEditLocations();
      const button = event.target.closest('[data-compact-edit-location]');
      if (!button || !canUseTab('urun')) return;
      const id = button.dataset.compactEditLocation;
      if (!editMembers.some(row=>String(row.id)===String(id))) return;
      closeEditLocations();
      openEditModal(id);
    });
    // This separate chooser never changes stock or product data.
    document.addEventListener('keydown',event=>{
      if (byId('compactEditLocationModal').classList.contains('hidden')) return;
      if (event.key === 'Escape') { event.preventDefault(); closeEditLocations(); }
      if (event.key === 'Tab') {
        const nodes = [...byId('compactEditLocationModal').querySelectorAll('button')].filter(node=>!node.disabled);
        const first=nodes[0],last=nodes[nodes.length-1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault();last?.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault();first?.focus(); }
      }
    });
  }
  window.EkranCompactUI = {renderItems,syncOperation,openOperation,openEdit,init,localize,closeEditLocations};
})();
