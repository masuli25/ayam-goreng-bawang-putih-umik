
const SPREADSHEET_ID = '1nqqVCMxU4zD1rPjdBzIJON92ZnGlFil2';
const ADMIN_PIN = '456456';


function doGet(e) {
  if (e && e.parameter && e.parameter.cek === '1') {
  return cekPesananUMIK();
} 
  if (e && e.parameter && e.parameter.admin === '1') {
  return HtmlService.createHtmlOutputFromFile('Admin')
    .setTitle('UMIK Admin Panel')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

    const data = {
      produk: readSheet(ss, 'PRODUK').filter(p =>
        String(p.tersedia).toUpperCase() === 'YA'
      ),
      pengaturan: readSheet(ss, 'PENGATURAN'),
      kategori: readSheet(ss, 'KATEGORI'),
      pilihan: readSheet(ss, 'PILIHAN')
    };


    const result = {
      success: true,
      data: data
    };

    const callback = e && e.parameter ? e.parameter.callback : '';

    if (callback) {
      if (!/^[a-zA-Z_$][0-9a-zA-Z_$]*$/.test(callback)) {
        throw new Error('Nama callback tidak valid.');
      }

      return ContentService
        .createTextOutput(callback + '(' + JSON.stringify(result) + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }

    return ContentService
      .createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({
        success: false,
        message: err.message
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}



function doPost(e) {
  try {
    let body = {};

    // Menerima kiriman formulir website maupun JSON.
    if (e && e.parameter && e.parameter.action) {
      body = e.parameter;
    } else if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }

    // Pesanan pelanggan tidak memerlukan PIN Admin.
    if (body.action === 'saveOrder') {
      const payload = body.payload
        ? JSON.parse(body.payload)
        : body.data;

      const result = saveCustomerOrder(payload);
      return json({ success: true, result: result });
    }

    // Perintah Admin tetap wajib menggunakan PIN.
    if (body.pin !== ADMIN_PIN) {
      return json({ success: false, message: 'PIN admin salah.' });
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    let result;

    if (body.action === 'saveProduct') {
      result = saveRow(ss, 'PRODUK', body.data, 'id');
    } else if (body.action === 'deleteProduct') {
      result = deleteRow(ss, 'PRODUK', body.id, 'id');
    } else if (body.action === 'saveSetting') {
      result = saveRow(ss, 'PENGATURAN', body.data, 'kunci');
    } else if (body.action === 'saveCategory') {
      result = saveRow(ss, 'KATEGORI', body.data, 'kategori_id');
    } else {
      throw new Error('Perintah tidak dikenal.');
    }

    return json({ success: true, result: result });

  } catch (err) {
    return json({ success: false, message: err.message });
  }
}


function readSheet(ss, name) {
  const sheet = ss.getSheetByName(name);
  if (!sheet) throw new Error('Tab ' + name + ' tidak ditemukan.');

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(h => String(h).trim());

  return values.slice(1)
    .filter(row => row.some(cell => cell !== ''))
    .map(row => {
      const obj = {};
      headers.forEach((header, i) => obj[header] = row[i]);
      return obj;
    });
}

function saveRow(ss, sheetName, data, keyName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Tab ' + sheetName + ' tidak ditemukan.');

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0].map(h => String(h).trim());

  if (!data || !data[keyName]) {
    throw new Error('Kolom ' + keyName + ' wajib diisi.');
  }

  const values = sheet.getDataRange().getValues();
  const keyColumn = headers.indexOf(keyName);

  if (keyColumn < 0) throw new Error('Kolom ' + keyName + ' tidak ditemukan.');

  let rowNumber = -1;

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][keyColumn]) === String(data[keyName])) {
      rowNumber = i + 1;
      break;
    }
  }

  const newRow = headers.map(header =>
    Object.prototype.hasOwnProperty.call(data, header) ? data[header] : ''
  );

  if (rowNumber > 0) {
    sheet.getRange(rowNumber, 1, 1, headers.length).setValues([newRow]);
  } else {
    sheet.appendRow(newRow);
  }

  return 'Data berhasil disimpan.';
}

function deleteRow(ss, sheetName, id, keyName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Tab ' + sheetName + ' tidak ditemukan.');

  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const keyColumn = headers.indexOf(keyName);

  if (keyColumn < 0) throw new Error('Kolom ID tidak ditemukan.');

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][keyColumn]) === String(id)) {
      sheet.deleteRow(i + 1);
      return 'Data berhasil dihapus.';
    }
  }

  throw new Error('Data tidak ditemukan.');
}

function json(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function cekPIN(pin) {
  if (String(pin) !== String(ADMIN_PIN)) {
    throw new Error('PIN admin salah.');
  }
  return true;
}

function adminGetData(pin) {
  cekPIN(pin);
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  return {
    produk: readSheet(ss, 'PRODUK'),
    pengaturan: readSheet(ss, 'PENGATURAN'),
    kategori: readSheet(ss, 'KATEGORI'),
    pilihan: readSheet(ss, 'PILIHAN')
  };
}

function adminSaveProduct(pin, data) {
  cekPIN(pin);
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return saveRow(ss, 'PRODUK', data, 'id');
}

function adminDeleteProduct(pin, id) {
  cekPIN(pin);
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return deleteRow(ss, 'PRODUK', id, 'id');
}

function adminSaveSetting(pin, data) {
  cekPIN(pin);
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return saveRow(ss, 'PENGATURAN', data, 'kunci');
}

function adminSaveCategory(pin, data) {
  cekPIN(pin);
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return saveRow(ss, 'KATEGORI', data, 'kategori_id');
}

// =====================================
// SISTEM PESANAN AYAM BAWANG UMIK
// =====================================

const ORDER_SHEET = 'PESANAN';

function ensureOrderSheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(ORDER_SHEET);

  if (!sheet) {
    sheet = ss.insertSheet(ORDER_SHEET);
    sheet.appendRow([
      'order_id',
      'created_at',
      'customer',
      'phone',
      'service',
      'order_time',
      'address',
      'payment',
      'notes',
      'items_json',
      'subtotal',
      'shipping_fee',
      'total',
      'status',
      'completed_at'
    ]);
    sheet.setFrozenRows(1);
    return sheet;
  }

  // Tambahkan kolom baru di paling kanan. Kolom lama tidak dipindah/ditimpa.
  const requiredHeaders = ['completed_at', 'landmark', 'maps_url', 'latitude', 'longitude', 'distance_km', 'shipping_confirm_required'];
  let headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1))
    .getValues()[0].map(h => String(h).trim());

  requiredHeaders.forEach(header => {
    if (headers.indexOf(header) === -1) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
      headers.push(header);
    }
  });

  return sheet;
}

function saveCustomerOrder(data) {
  if (!data || !data.customer || !data.items || !data.items.length) {
    throw new Error('Data pesanan tidak lengkap.');
  }

  const service = String(data.service || '').trim();
  if (service !== 'Diantar' && service !== 'Ambil sendiri') {
    throw new Error('Metode pesanan tidak valid.');
  }

  let distanceKm = '';
  let shippingFee = 0;
  let shippingConfirmRequired = false;
  let landmark = '';
  let mapsUrl = '';
  let latitude = '';
  let longitude = '';

  if (service === 'Diantar') {
    const address = String(data.address || '').trim();
    landmark = String(data.landmark || '').trim().substring(0, 300);
    mapsUrl = String(data.maps_url || '').trim().substring(0, 500);
    distanceKm = Number(data.distance_km);
    latitude = Number(data.latitude);
    longitude = Number(data.longitude);

    if (!address || !landmark || !mapsUrl) {
      throw new Error('Alamat, patokan rumah, dan tautan Maps wajib diisi.');
    }
    if (!Number.isFinite(distanceKm) || distanceKm <= 0 ||
        !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new Error('Data lokasi atau jarak pengantaran tidak valid.');
    }

    if (distanceKm <= 1.5) shippingFee = 0;
    else if (distanceKm <= 2) shippingFee = 2000;
    else if (distanceKm <= 3) shippingFee = 3000;
    else if (distanceKm <= 4) shippingFee = 4000;
    else if (distanceKm <= 5) shippingFee = 5000;
    else if (distanceKm <= 6) shippingFee = 6000;
    else if (distanceKm <= 8) shippingFee = 7000;
    else shippingConfirmRequired = true;
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = ensureOrderSheet();
    const orderId = 'UMIK-' +
      Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd-HHmmss') +
      '-' + Math.floor(100 + Math.random() * 900);

    const subtotal = Number(data.subtotal || 0);
    const record = {
      order_id: orderId,
      created_at: new Date(),
      customer: String(data.customer).substring(0, 100),
      phone: String(data.phone || '').substring(0, 30),
      service: service,
      order_time: String(data.order_time || ''),
      address: service === 'Diantar' ? String(data.address || '').trim().substring(0, 500) : 'Ambil sendiri di toko UMIK',
      landmark: service === 'Diantar' ? landmark : '',
      maps_url: service === 'Diantar' ? mapsUrl : '',
      latitude: service === 'Diantar' ? latitude : '',
      longitude: service === 'Diantar' ? longitude : '',
      distance_km: service === 'Diantar' ? distanceKm : '',
      shipping_confirm_required: shippingConfirmRequired ? 'YA' : 'TIDAK',
      payment: String(data.payment || ''),
      notes: String(data.notes || '').substring(0, 1000),
      items_json: JSON.stringify(data.items),
      subtotal: subtotal,
      shipping_fee: shippingFee,
      total: subtotal + shippingFee,
      status: 'BARU',
      completed_at: ''
    };

    const lastColumn = sheet.getLastColumn();
    const headers = sheet.getRange(1, 1, 1, lastColumn)
      .getValues()[0].map(h => String(h).trim());
    const row = headers.map(header =>
      Object.prototype.hasOwnProperty.call(record, header) ? record[header] : ''
    );

    sheet.appendRow(row);

    return {
      order_id: orderId,
      shipping_fee: shippingFee,
      shipping_confirm_required: shippingConfirmRequired,
      total: subtotal + shippingFee,
      message: 'Pesanan berhasil disimpan.'
    };

  } finally {
    lock.releaseLock();
  }
}

function adminSaveManualOrder(pin, data) {
  cekPIN(pin);
  data = data || {};
  const customer = String(data.customer || 'Pelanggan Toko').trim().substring(0, 100);
  const payment = String(data.payment || '').trim();
  const paidStatus = String(data.paid_status || '').trim();
  const notes = String(data.notes || '').trim().substring(0, 1000);
  const requestedItems = Array.isArray(data.items) ? data.items : [];
  if (!requestedItems.length) throw new Error('Pilih minimal satu produk.');
  if (['TUNAI', 'QRIS', 'TRANSFER'].indexOf(payment) === -1) throw new Error('Metode pembayaran tidak valid.');
  if (['SUDAH DIBAYAR', 'BELUM DIBAYAR'].indexOf(paidStatus) === -1) throw new Error('Status pembayaran tidak valid.');

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const productRows = readSheet(ss, 'PRODUK');
  const choiceRows = readSheet(ss, 'PILIHAN');
  const productMap = {};
  productRows.forEach(row => {
    const id = String(row.id || '');
    if (id) productMap[id] = {id:id,name:String(row.nama_produk || ''),price:Number(row.harga || 0),available:String(row.tersedia || 'YA').toUpperCase() === 'YA'};
  });

  const items = [];
  let subtotal = 0;
  requestedItems.forEach(requested => {
    const product = productMap[String(requested.productId || requested.id || '')];
    const qty = Number(requested.qty || 0);
    if (!product || !product.available) throw new Error('Produk tidak ditemukan atau sedang tidak tersedia.');
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 99) throw new Error('Jumlah produk tidak valid.');
    const productChoices = choiceRows.filter(choice => String(choice.produk_id) === product.id);
    const groups = [...new Set(productChoices.map(choice => String(choice.grup || '').trim()).filter(Boolean))];
    const requestedOptions = Array.isArray(requested.options) ? requested.options : [];
    const selectedOptions = [];
    groups.forEach(group => {
      const selected = requestedOptions.find(option => String(option.group || '').trim() === group);
      if (!selected) throw new Error('Lengkapi pilihan ' + group + ' untuk menu ' + product.name + '.');
      const choice = productChoices.find(row => String(row.grup || '').trim() === group && String(row.nama_pilihan || '') === String(selected.name || '') && String(row.tersedia || 'READY').toUpperCase() === 'READY');
      if (!choice) throw new Error('Pilihan ' + group + ' pada menu ' + product.name + ' tidak tersedia.');
      selectedOptions.push({group:group,name:String(choice.nama_pilihan),price:Number(choice.tambahan_harga || 0)});
    });
    if (requestedOptions.length !== selectedOptions.length) throw new Error('Ada pilihan tambahan yang tidak valid pada menu ' + product.name + '.');
    const unitPrice = product.price + selectedOptions.reduce((sum, option) => sum + option.price, 0);
    items.push({productId:product.id,id:product.id,name:product.name,basePrice:product.price,price:product.price,qty:qty,options:selectedOptions,personName:String(requested.personName || '').trim().substring(0,40)});
    subtotal += unitPrice * qty;
  });
  if (!Number.isSafeInteger(subtotal) || subtotal <= 0) throw new Error('Total pesanan tidak valid.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = ensureOrderSheet();
    const now = new Date();
    const orderId = 'TOKO-' + Utilities.formatDate(now, 'Asia/Jakarta', 'yyyyMMdd-HHmmss') + '-' + Math.floor(100 + Math.random() * 900);
    const record = {
      order_id:orderId,created_at:now,customer:customer,phone:'',
      service:'DATANG LANGSUNG',order_time:Utilities.formatDate(now, 'Asia/Jakarta', 'HH:mm'),
      address:'Pembelian langsung di toko',payment:payment,
      notes:(paidStatus + (notes ? ' • ' + notes : '')).substring(0,1000),
      items_json:JSON.stringify(items),subtotal:subtotal,shipping_fee:0,total:subtotal,status:'BARU',completed_at:''
    };
    const headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(h=>String(h).trim());
    sheet.appendRow(headers.map(header=>Object.prototype.hasOwnProperty.call(record,header)?record[header]:''));
    return {success:true,order_id:orderId,total:subtotal,items:items};
  } finally {
    lock.releaseLock();
  }
}

function adminUpdateOrderStatus(pin, orderId, status) {
  cekPIN(pin);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = ensureOrderSheet();
    const values = sheet.getDataRange().getValues();
    const headers = values[0].map(h => String(h).trim());
    const idCol = headers.indexOf('order_id');
    const statusCol = headers.indexOf('status');
    const completedCol = headers.indexOf('completed_at');

    if (idCol === -1 || statusCol === -1 || completedCol === -1) {
      throw new Error('Kolom pesanan tidak lengkap.');
    }

    const newStatus = String(status || '').trim();

    for (let i = 1; i < values.length; i++) {
      if (String(values[i][idCol]) === String(orderId)) {
        const oldStatus = String(values[i][statusCol] || '').trim().toUpperCase();

        sheet.getRange(i + 1, statusCol + 1).setValue(newStatus);

        // Catat waktu hanya saat status pertama kali berubah menjadi SELESAI.
        // Jika status dibuka kembali lalu diselesaikan lagi, waktu selesai diperbarui.
        if (newStatus.toUpperCase() === 'SELESAI' && oldStatus !== 'SELESAI') {
          sheet.getRange(i + 1, completedCol + 1).setValue(new Date());
          sheet.getRange(i + 1, completedCol + 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
        }

        return 'Status pesanan diperbarui.';
      }
    }

    throw new Error('Pesanan tidak ditemukan.');
  } finally {
    lock.releaseLock();
  }
}

function adminCompleteOrdersBulk(pin, orderIds) {
  cekPIN(pin);

  if (!Array.isArray(orderIds) || orderIds.length === 0) {
    throw new Error('Pilih minimal satu pesanan.');
  }

  const ids = [...new Set(orderIds.map(id => String(id || '').trim()).filter(Boolean))];
  if (!ids.length) throw new Error('ID pesanan tidak valid.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = ensureOrderSheet();
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) throw new Error('Belum ada pesanan.');

    const headers = values[0].map(h => String(h).trim());
    const idCol = headers.indexOf('order_id');
    const statusCol = headers.indexOf('status');
    const completedCol = headers.indexOf('completed_at');
    if ([idCol, statusCol, completedCol].includes(-1)) {
      throw new Error('Kolom pesanan tidak lengkap.');
    }

    const wanted = new Set(ids);
    const now = new Date();
    let updated = 0;

    for (let i = 1; i < values.length; i++) {
      const id = String(values[i][idCol] || '').trim();
      if (!wanted.has(id)) continue;

      const oldStatus = String(values[i][statusCol] || '').trim().toUpperCase();
      if (oldStatus === 'SELESAI') continue;

      sheet.getRange(i + 1, statusCol + 1).setValue('SELESAI');
      sheet.getRange(i + 1, completedCol + 1)
        .setValue(now)
        .setNumberFormat('dd/MM/yyyy HH:mm:ss');
      updated++;
    }

    if (updated === 0) {
      throw new Error('Tidak ada pesanan terpilih yang perlu diselesaikan.');
    }

    return {
      success: true,
      updated: updated,
      message: updated + ' pesanan berhasil ditandai SELESAI.'
    };
  } finally {
    lock.releaseLock();
  }
}

function adminGetOrders(pin) {
  cekPIN(pin);

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('PESANAN');

  if (!sheet) {
    throw new Error('Tab PESANAN tidak ditemukan.');
  }

  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return [];
  }

  const headers = values[0].map(h => String(h).trim());

  const orders = values.slice(1)
    .filter(row => row[0] !== '')
    .map(row => {
      const obj = {};

      headers.forEach((header, i) => {
        obj[header] = row[i];
      });

      try {
        obj.items = JSON.parse(obj.items_json || '[]');
      } catch (e) {
        obj.items = [];
      }

      obj.created_at = obj.created_at instanceof Date
        ? Utilities.formatDate(
            obj.created_at,
            'Asia/Jakarta',
            'dd/MM/yyyy HH:mm'
          )
        : String(obj.created_at || '');

      return obj;
    });

  return orders.reverse();
}

function adminUpdateShipping(pin, orderId, shippingFee) {
  cekPIN(pin);

  const sheet = ensureOrderSheet();
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());

  const idCol = headers.indexOf('order_id');
  const feeCol = headers.indexOf('shipping_fee');
  const subtotalCol = headers.indexOf('subtotal');
  const totalCol = headers.indexOf('total');

  if ([idCol, feeCol, subtotalCol, totalCol].includes(-1)) {
    throw new Error('Struktur kolom PESANAN tidak sesuai.');
  }

  const fee = Number(shippingFee || 0);
  if (!Number.isFinite(fee) || fee < 0) {
    throw new Error('Ongkir tidak valid.');
  }

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][idCol]) === String(orderId)) {
      const subtotal = Number(values[i][subtotalCol] || 0);

      sheet.getRange(i + 1, feeCol + 1).setValue(fee);
      sheet.getRange(i + 1, totalCol + 1).setValue(subtotal + fee);

      return {
        subtotal: subtotal,
        shipping_fee: fee,
        total: subtotal + fee
      };
    }
  }

  throw new Error('Pesanan tidak ditemukan.');
}



function tesHasilAdminGetOrders(pin) {
  const hasil = adminGetOrders(pin);

  return {
    jumlah: hasil.length,
    data: hasil.map(order => ({
      order_id: order.order_id,
      customer: order.customer,
      total: order.total,
      status: order.status
    }))
  };
}


function adminGetOrdersForPage(pin) {
  cekPIN(pin);

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('PESANAN');

  if (!sheet || sheet.getLastRow() < 2) {
    return [];
  }

  const values = sheet.getDataRange().getDisplayValues();
  const headers = values[0].map(h => String(h).trim());

  return values.slice(1)
    .filter(row => row.some(cell => cell !== ''))
    .map(row => {
      const obj = {};

      headers.forEach((header, i) => {
        obj[header] = String(row[i] || '');
      });

      try {
        obj.items = JSON.parse(obj.items_json || '[]');
      } catch (e) {
        obj.items = [];
      }

      obj.subtotal = Number(obj.subtotal || 0);
      obj.shipping_fee = Number(obj.shipping_fee || 0);
      obj.total = Number(obj.total || 0);

      return obj;
    })
    .reverse();
}

function adminGetReceiptSettings(pin) {
  cekPIN(pin);

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName('PENGATURAN');

  const result = {
    receiptTitle: 'AYAM GORENG BAWANG PUTIH UMIK',
    receiptHeader: '',
    receiptFooter: 'TERIMA KASIH SUDAH MEMESAN',
    receiptFont: 'normal'
  };

  if (!sheet) return result;

  const values = sheet.getDataRange().getValues();

  values.forEach(row => {
    const key = String(row[0] || '').trim();
    const value = row[1];

    if (key === 'receiptTitle') result.receiptTitle = String(value || '');
    if (key === 'receiptHeader') result.receiptHeader = String(value || '');
    if (key === 'receiptFooter') result.receiptFooter = String(value || '');
    if (key === 'receiptFont') result.receiptFont = String(value || 'normal');
  });

  return result;
}

function adminSaveReceiptSettings(pin, settings) {
  cekPIN(pin);

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName('PENGATURAN');

  if (!sheet) {
    sheet = ss.insertSheet('PENGATURAN');
  }

  const values = sheet.getDataRange().getValues();

  const settingsMap = {
    receiptTitle: String(settings.receiptTitle || ''),
    receiptHeader: String(settings.receiptHeader || ''),
    receiptFooter: String(settings.receiptFooter || ''),
    receiptFont: String(settings.receiptFont || 'normal')
  };

  Object.keys(settingsMap).forEach(key => {
    let found = false;

    for (let i = 0; i < values.length; i++) {
      if (String(values[i][0] || '').trim() === key) {
        sheet.getRange(i + 1, 2).setValue(settingsMap[key]);
        found = true;
        break;
      }
    }

    if (!found) {
      sheet.appendRow([key, settingsMap[key]]);
    }
  });

  return { success: true };
}

function adminDeleteOrder(pin, orderId) {
  cekPIN(pin);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('PESANAN');

    if (!sheet || sheet.getLastRow() < 2) {
      throw new Error('Data pesanan tidak ditemukan.');
    }

    const values = sheet.getDataRange().getDisplayValues();
    const headers = values[0].map(h => String(h).trim());

    const idColumn = headers.indexOf('order_id');

    if (idColumn === -1) {
      throw new Error('Kolom order_id tidak ditemukan.');
    }

    for (let i = 1; i < values.length; i++) {
      if (String(values[i][idColumn]).trim() === String(orderId).trim()) {
        sheet.deleteRow(i + 1);

        return {
          success: true,
          order_id: orderId
        };
      }
    }

    throw new Error('Pesanan tidak ditemukan.');

  } finally {
    lock.releaseLock();
  }
}

function adminGetSalesReport(pin, filters) {
  cekPIN(pin);

  filters = filters || {};
  const startDate = String(filters.startDate || '').trim();
  const endDate = String(filters.endDate || '').trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || startDate > endDate) {
    throw new Error('Rentang tanggal laporan tidak valid.');
  }

  const sheet = ensureOrderSheet();
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    return {
      startDate: startDate, endDate: endDate,
      orderCount: 0, totalRevenue: 0, menuRevenue: 0,
      shippingRevenue: 0, totalItems: 0, averageOrderValue: 0,
      products: [], payments: [], daily: []
    };
  }

  const headers = values[0].map(h => String(h).trim());
  const col = {
    status: headers.indexOf('status'),
    completed: headers.indexOf('completed_at'),
    total: headers.indexOf('total'),
    subtotal: headers.indexOf('subtotal'),
    shipping: headers.indexOf('shipping_fee'),
    payment: headers.indexOf('payment'),
    items: headers.indexOf('items_json')
  };

  if (Object.values(col).some(index => index === -1)) {
    throw new Error('Struktur kolom PESANAN tidak sesuai.');
  }

  let orderCount = 0;
  let totalRevenue = 0;
  let menuRevenue = 0;
  let shippingRevenue = 0;
  let totalItems = 0;
  const products = {};
  const payments = {};
  const daily = {};

  values.slice(1).forEach(row => {
    if (String(row[col.status] || '').trim().toUpperCase() !== 'SELESAI') return;

    const completedAt = row[col.completed];
    // Pesanan lama yang belum mempunyai completed_at sengaja tidak ditebak tanggalnya.
    if (!(completedAt instanceof Date) || isNaN(completedAt.getTime())) return;

    const dateKey = Utilities.formatDate(completedAt, 'Asia/Jakarta', 'yyyy-MM-dd');
    if (dateKey < startDate || dateKey > endDate) return;

    const orderTotal = Number(row[col.total] || 0);
    const orderSubtotal = Number(row[col.subtotal] || 0);
    const orderShipping = Number(row[col.shipping] || 0);
    const paymentName = String(row[col.payment] || '').trim() || 'Tidak diketahui';
    const items = parseUMIKItems_(row[col.items]);

    orderCount++;
    totalRevenue += orderTotal;
    menuRevenue += orderSubtotal;
    shippingRevenue += orderShipping;

    if (!payments[paymentName]) payments[paymentName] = { method: paymentName, orders: 0, total: 0 };
    payments[paymentName].orders++;
    payments[paymentName].total += orderTotal;

    if (!daily[dateKey]) daily[dateKey] = { date: dateKey, orders: 0, items: 0, total: 0 };
    daily[dateKey].orders++;
    daily[dateKey].total += orderTotal;

    items.forEach(item => {
      const name = String(item.name || item.nama_produk || 'Menu tanpa nama').trim();
      const qty = Number(item.qty || 0);
      if (!Number.isFinite(qty) || qty <= 0) return;

      const optionTotal = (Array.isArray(item.options) ? item.options : [])
        .reduce((sum, option) => sum + Number(option.price || 0), 0);
      const unitPrice = Number(item.basePrice || item.price || 0) + optionTotal;
      const lineRevenue = unitPrice * qty;

      if (!products[name]) products[name] = { name: name, qty: 0, revenue: 0 };
      products[name].qty += qty;
      products[name].revenue += lineRevenue;
      totalItems += qty;
      daily[dateKey].items += qty;
    });
  });

  return {
    startDate: startDate,
    endDate: endDate,
    orderCount: orderCount,
    totalRevenue: totalRevenue,
    menuRevenue: menuRevenue,
    shippingRevenue: shippingRevenue,
    totalItems: totalItems,
    averageOrderValue: orderCount ? totalRevenue / orderCount : 0,
    products: Object.keys(products).map(key => products[key]).sort((a, b) => b.qty - a.qty),
    payments: Object.keys(payments).map(key => payments[key]).sort((a, b) => b.total - a.total),
    daily: Object.keys(daily).sort().map(key => daily[key])
  };
}


/* PENGHASILAN MANUAL GRABFOOD & SHOPEEFOOD */
const PLATFORM_REVENUE_SHEET = 'PENDAPATAN_PLATFORM';

function ensurePlatformRevenueSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = ss.getSheetByName(PLATFORM_REVENUE_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(PLATFORM_REVENUE_SHEET);
    sheet.appendRow(['id', 'tanggal', 'platform', 'penghasilan_bersih', 'catatan', 'created_at']);
    sheet.setFrozenRows(1);
    sheet.getRange('B:B').setNumberFormat('yyyy-mm-dd');
    sheet.getRange('D:D').setNumberFormat('"Rp" #,##0');
  }
  return sheet;
}

function adminSavePlatformRevenue(pin, data) {
  cekPIN(pin);
  data = data || {};
  const date = String(data.tanggal || '').trim();
  const platform = String(data.platform || '').trim();
  const amount = Number(data.penghasilan_bersih || 0);
  const note = String(data.catatan || '').trim().substring(0, 250);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Tanggal penghasilan tidak valid.');
  if (['GrabFood', 'ShopeeFood'].indexOf(platform) === -1) throw new Error('Pilih GrabFood atau ShopeeFood.');
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Penghasilan bersih harus berupa angka lebih dari 0.');

  const sheet = ensurePlatformRevenueSheet_();
  const id = 'PLAT-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  sheet.appendRow([id, date, platform, amount, note, new Date()]);
  return { success: true, id: id, message: 'Penghasilan platform berhasil disimpan.' };
}

function adminGetPlatformRevenue(pin, filters) {
  cekPIN(pin);
  filters = filters || {};
  const startDate = String(filters.startDate || '').trim();
  const endDate = String(filters.endDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || startDate > endDate) {
    throw new Error('Rentang tanggal laporan platform tidak valid.');
  }

  const sheet = ensurePlatformRevenueSheet_();
  if (sheet.getLastRow() < 2) return { entries: [], grabFood: 0, shopeeFood: 0, total: 0 };

  const rows = sheet.getDataRange().getValues().slice(1);
  const entries = [];
  let grabFood = 0;
  let shopeeFood = 0;

  rows.forEach(row => {
    const dateValue = row[1];
    const date = dateValue instanceof Date
      ? Utilities.formatDate(dateValue, 'Asia/Jakarta', 'yyyy-MM-dd')
      : String(dateValue || '').slice(0, 10);
    if (date < startDate || date > endDate) return;

    const platform = String(row[2] || '');
    const amount = Number(row[3] || 0);
    if (platform === 'GrabFood') grabFood += amount;
    if (platform === 'ShopeeFood') shopeeFood += amount;
    entries.push({
      id: String(row[0] || ''),
      tanggal: date,
      platform: platform,
      penghasilan_bersih: amount,
      catatan: String(row[4] || '')
    });
  });

  entries.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  return { entries: entries, grabFood: grabFood, shopeeFood: shopeeFood, total: grabFood + shopeeFood };
}

function parseUMIKItems_(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(String(raw || '[]'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

// =====================================
// BOOKING PESANAN TERJADWAL UMIK
// Terpisah dari PESANAN website dan KASIR.
// =====================================
const BOOKING_SHEET = 'BOOKING';
const BOOKING_HEADERS = ['booking_id','created_at','customer','phone','pickup_date','pickup_time','service','address','notes','items_json','subtotal','shipping_fee','total','dp_amount','dp_method','dp_paid_at','paid_total','remaining_amount','payment_status','order_status','completed_at','sales_order_id','settlement_method','settled_at'];
function ensureBookingSheet_() {
  const ss=SpreadsheetApp.openById(SPREADSHEET_ID);let sh=ss.getSheetByName(BOOKING_SHEET);
  if(!sh){sh=ss.insertSheet(BOOKING_SHEET);sh.getRange(1,1,1,BOOKING_HEADERS.length).setValues([BOOKING_HEADERS]);sh.setFrozenRows(1);return sh;}
  let hs=sh.getRange(1,1,1,Math.max(sh.getLastColumn(),1)).getValues()[0].map(x=>String(x).trim());
  BOOKING_HEADERS.forEach(h=>{if(hs.indexOf(h)<0){sh.getRange(1,sh.getLastColumn()+1).setValue(h);hs.push(h);}});return sh;
}
function adminCreateBooking(pin,data){
  cekPIN(pin);data=data||{};const customer=String(data.customer||'').trim().substring(0,100),phone=String(data.phone||'').trim().substring(0,30);
  const date=String(data.pickup_date||'').trim(),time=String(data.pickup_time||'').trim(),service=String(data.service||'Ambil sendiri').trim();
  const address=String(data.address||'').trim().substring(0,500),notes=String(data.notes||'').trim().substring(0,1000);
  const requested=Array.isArray(data.items)?data.items:[],dp=Number(data.dp_amount||0),dpMethod=String(data.dp_method||'').trim(),shipping=Number(data.shipping_fee||0);
  if(!customer)throw new Error('Nama pelanggan wajib diisi.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Tanggal booking tidak valid.');
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error('Jam booking tidak valid.');
  if(['Ambil sendiri','Diantar'].indexOf(service)<0)throw new Error('Metode pesanan tidak valid.');
  if(service==='Diantar'&&!address)throw new Error('Alamat wajib diisi untuk pesanan diantar.');
  if(!requested.length)throw new Error('Pilih minimal satu produk.');
  if(!Number.isSafeInteger(dp)||dp<0)throw new Error('Nominal DP tidak valid.');
  if(dp>0&&['TUNAI','QRIS','TRANSFER'].indexOf(dpMethod)<0)throw new Error('Metode pembayaran DP tidak valid.');
  if(!Number.isSafeInteger(shipping)||shipping<0)throw new Error('Ongkos kirim tidak valid.');
  const ss=SpreadsheetApp.openById(SPREADSHEET_ID),products=readSheet(ss,'PRODUK'),choices=readSheet(ss,'PILIHAN'),map={};
  products.forEach(p=>{if(p.id)map[String(p.id)]={id:String(p.id),name:String(p.nama_produk||''),price:Number(p.harga||0),available:String(p.tersedia||'YA').toUpperCase()==='YA'};});
  const items=[];let subtotal=0;
  requested.forEach(req=>{
    const p=map[String(req.productId||req.id||'')],qty=Number(req.qty||0);if(!p||!p.available)throw new Error('Produk tidak ditemukan atau tidak tersedia.');
    if(!Number.isSafeInteger(qty)||qty<1||qty>99)throw new Error('Jumlah produk tidak valid.');
    const pc=choices.filter(c=>String(c.produk_id)===p.id),groups=[...new Set(pc.map(c=>String(c.grup||'').trim()).filter(Boolean))],opts=Array.isArray(req.options)?req.options:[],selected=[];
    groups.forEach(g=>{const o=opts.find(x=>String(x.group||'').trim()===g);if(!o)throw new Error('Lengkapi pilihan '+g+' untuk menu '+p.name+'.');
      const c=pc.find(x=>String(x.grup||'').trim()===g&&String(x.nama_pilihan||'')===String(o.name||'')&&String(x.tersedia||'READY').toUpperCase()==='READY');
      if(!c)throw new Error('Pilihan '+g+' pada '+p.name+' tidak tersedia.');selected.push({group:g,name:String(c.nama_pilihan),price:Number(c.tambahan_harga||0)});});
    if(opts.length!==selected.length)throw new Error('Ada pilihan tambahan tidak valid pada '+p.name+'.');
    subtotal+=(p.price+selected.reduce((s,x)=>s+x.price,0))*qty;items.push({productId:p.id,id:p.id,name:p.name,basePrice:p.price,price:p.price,qty:qty,options:selected,personName:String(req.personName||'').trim().substring(0,40)});
  });
  if(!Number.isSafeInteger(subtotal)||subtotal<=0)throw new Error('Total pesanan tidak valid.');
  const total=subtotal+shipping;if(dp>total)throw new Error('DP tidak boleh melebihi total pesanan.');
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const sh=ensureBookingSheet_(),now=new Date(),id='BK-'+Utilities.formatDate(now,'Asia/Jakarta','yyyyMMdd-HHmmss')+'-'+Math.floor(100+Math.random()*900),remaining=total-dp;
    const rec={booking_id:id,created_at:now,customer:customer,phone:phone,pickup_date:date,pickup_time:time,service:service,address:service==='Diantar'?address:'',notes:notes,items_json:JSON.stringify(items),subtotal:subtotal,shipping_fee:shipping,total:total,dp_amount:dp,dp_method:dp>0?dpMethod:'',dp_paid_at:dp>0?now:'',paid_total:dp,remaining_amount:remaining,payment_status:remaining===0?'LUNAS':dp>0?'DP DIBAYAR':'BELUM BAYAR',order_status:'MENUNGGU',completed_at:'',sales_order_id:'',settlement_method:'',settled_at:''};
    const hs=sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0].map(x=>String(x).trim());sh.appendRow(hs.map(h=>Object.prototype.hasOwnProperty.call(rec,h)?rec[h]:''));return {booking_id:id,total:total,dp_amount:dp,remaining_amount:remaining,items:items};
  }finally{lock.releaseLock();}
}
function adminGetBookings(pin){
  cekPIN(pin);const sh=ensureBookingSheet_(),v=sh.getDataRange().getDisplayValues();if(v.length<2)return [];const hs=v[0].map(x=>String(x).trim());
  return v.slice(1).filter(r=>r.some(x=>x!=='')).map(r=>{const o={};hs.forEach((h,i)=>o[h]=r[i]);try{o.items=JSON.parse(o.items_json||'[]');}catch(e){o.items=[];}['subtotal','shipping_fee','total','dp_amount','paid_total','remaining_amount'].forEach(k=>o[k]=Number(o[k]||0));return o;}).reverse();
}
function adminAddBookingPayment(pin,id,amount,method){
  cekPIN(pin);amount=Number(amount||0);method=String(method||'').trim();if(!Number.isSafeInteger(amount)||amount<=0)throw new Error('Nominal pembayaran harus lebih dari 0.');
  if(['TUNAI','QRIS','TRANSFER'].indexOf(method)<0)throw new Error('Metode pembayaran tidak valid.');
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{const sh=ensureBookingSheet_(),v=sh.getDataRange().getValues(),h=v[0].map(x=>String(x).trim()),ci=h.indexOf('booking_id'),pi=h.indexOf('paid_total'),ri=h.indexOf('remaining_amount'),si=h.indexOf('payment_status'),mi=h.indexOf('settlement_method'),ti=h.indexOf('settled_at');
    for(let i=1;i<v.length;i++)if(String(v[i][ci])===String(id)){const remaining=Number(v[i][ri]||0);if(amount>remaining)throw new Error('Pembayaran melebihi sisa tagihan.');
      const paid=Number(v[i][pi]||0)+amount,left=remaining-amount;sh.getRange(i+1,pi+1).setValue(paid);sh.getRange(i+1,ri+1).setValue(left);sh.getRange(i+1,si+1).setValue(left===0?'LUNAS':'DP DIBAYAR');sh.getRange(i+1,mi+1).setValue(method);sh.getRange(i+1,ti+1).setValue(new Date());return {paid_total:paid,remaining_amount:left};}
    throw new Error('Booking tidak ditemukan.');
  }finally{lock.releaseLock();}
}
function adminUpdateBookingStatus(pin,id,status){
  cekPIN(pin);status=String(status||'').trim().toUpperCase();if(['MENUNGGU','DIPROSES','SIAP DIAMBIL','SELESAI','DIBATALKAN'].indexOf(status)<0)throw new Error('Status booking tidak valid.');
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{const bs=ensureBookingSheet_(),v=bs.getDataRange().getValues(),h=v[0].map(x=>String(x).trim()),ci=h.indexOf('booking_id'),si=h.indexOf('order_status'),co=h.indexOf('completed_at'),sales=h.indexOf('sales_order_id');
    for(let i=1;i<v.length;i++)if(String(v[i][ci])===String(id)){const row=i+1;
      if(status==='SELESAI'){if(Number(v[i][h.indexOf('remaining_amount')]||0)>0)throw new Error('Booking belum lunas. Catat pelunasan terlebih dahulu.');
        if(!String(v[i][sales]||'')){const os=ensureOrderSheet(),oh=os.getRange(1,1,1,os.getLastColumn()).getValues()[0].map(x=>String(x).trim());
          const rec={order_id:String(v[i][ci]),created_at:v[i][h.indexOf('created_at')],customer:v[i][h.indexOf('customer')],phone:v[i][h.indexOf('phone')],service:v[i][h.indexOf('service')],order_time:v[i][h.indexOf('pickup_time')],address:v[i][h.indexOf('address')],payment:'BOOKING - DP '+String(v[i][h.indexOf('dp_method')]||'-')+' / PELUNASAN '+String(v[i][h.indexOf('settlement_method')]||'-'),notes:'Booking tanggal '+String(v[i][h.indexOf('pickup_date')])+(v[i][h.indexOf('notes')]?' • '+String(v[i][h.indexOf('notes')]):''),items_json:v[i][h.indexOf('items_json')],subtotal:v[i][h.indexOf('subtotal')],shipping_fee:v[i][h.indexOf('shipping_fee')],total:v[i][h.indexOf('total')],status:'SELESAI',completed_at:new Date()};
          os.appendRow(oh.map(k=>Object.prototype.hasOwnProperty.call(rec,k)?rec[k]:''));bs.getRange(row,sales+1).setValue(String(v[i][ci]));}
        bs.getRange(row,co+1).setValue(new Date());}
      bs.getRange(row,si+1).setValue(status);return 'Status booking diperbarui.';}
    throw new Error('Booking tidak ditemukan.');
  }finally{lock.releaseLock();}
}


/* ADMIN: EDIT PESANAN WEBSITE / KASIR / BOOKING */
function adminNormalizeEditedItems_(requestedItems) {
  if (!Array.isArray(requestedItems) || !requestedItems.length) throw new Error('Pesanan harus memiliki minimal satu menu.');
  const ss=SpreadsheetApp.openById(SPREADSHEET_ID),products=readSheet(ss,'PRODUK'),choices=readSheet(ss,'PILIHAN'),map={};
  products.forEach(p=>{if(p.id)map[String(p.id)]={id:String(p.id),name:String(p.nama_produk||''),price:Number(p.harga||0)};});
  const items=[];let subtotal=0;
  requestedItems.forEach(req=>{
    const p=map[String(req.productId||req.id||'')],qty=Number(req.qty||0);
    if(!p)throw new Error('Ada produk yang sudah tidak ditemukan di daftar produk.');
    if(!Number.isSafeInteger(qty)||qty<1||qty>99)throw new Error('Jumlah produk harus 1 sampai 99.');
    const pc=choices.filter(c=>String(c.produk_id)===p.id),groups=[...new Set(pc.map(c=>String(c.grup||'').trim()).filter(Boolean))],opts=Array.isArray(req.options)?req.options:[],selected=[];
    groups.forEach(g=>{
      const o=opts.find(x=>String(x.group||'').trim()===g);
      if(!o)throw new Error('Lengkapi pilihan '+g+' untuk menu '+p.name+'.');
      const c=pc.find(x=>String(x.grup||'').trim()===g&&String(x.nama_pilihan||'')===String(o.name||''));
      if(!c)throw new Error('Pilihan '+g+' pada '+p.name+' tidak valid.');
      const optionPrice=o.price==null?Number(c.tambahan_harga||0):Number(o.price);
      if(!Number.isSafeInteger(optionPrice)||optionPrice<0)throw new Error('Harga pilihan menu tidak valid.');
      selected.push({group:g,name:String(c.nama_pilihan),price:optionPrice});
    });
    if(opts.length!==selected.length)throw new Error('Ada pilihan tambahan yang tidak valid pada '+p.name+'.');
    const basePrice=req.basePrice==null?p.price:Number(req.basePrice);
    if(!Number.isSafeInteger(basePrice)||basePrice<0)throw new Error('Harga dasar menu tidak valid.');
    const unit=basePrice+selected.reduce((s,x)=>s+x.price,0);
    items.push({productId:p.id,id:p.id,name:String(req.name||p.name).substring(0,120),basePrice:basePrice,price:basePrice,qty:qty,options:selected,personName:String(req.personName||'').trim().substring(0,40)});
    subtotal+=unit*qty;
  });
  if(!Number.isSafeInteger(subtotal)||subtotal<=0)throw new Error('Subtotal pesanan tidak valid.');
  return {items:items,subtotal:subtotal};
}
function adminEditOrderUnified(pin,source,id,data){
  cekPIN(pin);source=String(source||'').toUpperCase();id=String(id||'').trim();data=data||{};
  if(!id||['PESANAN','BOOKING'].indexOf(source)<0)throw new Error('Sumber atau ID pesanan tidak valid.');
  const normalized=adminNormalizeEditedItems_(data.items),shipping=Number(data.shipping_fee||0);
  if(!Number.isSafeInteger(shipping)||shipping<0)throw new Error('Ongkos kirim tidak valid.');
  const total=normalized.subtotal+shipping;
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const ss=SpreadsheetApp.openById(SPREADSHEET_ID),sheet=source==='BOOKING'?ensureBookingSheet_():ensureOrderSheet();
    const values=sheet.getDataRange().getValues(),headers=values[0].map(h=>String(h).trim()),idHeader=source==='BOOKING'?'booking_id':'order_id',idCol=headers.indexOf(idHeader);
    if(idCol<0)throw new Error('Kolom ID tidak ditemukan.');
    for(let i=1;i<values.length;i++){
      if(String(values[i][idCol]).trim()!==id)continue;
      const row=i+1,old=values[i],get=k=>headers.indexOf(k)>=0?old[headers.indexOf(k)]:''; 
      const paid=source==='BOOKING'?Number(get('paid_total')||0):0,dp=source==='BOOKING'?Number(get('dp_amount')||0):0;
      if(source==='BOOKING'&&(total<paid||total<dp))throw new Error('Total baru tidak boleh lebih kecil dari pembayaran/DP yang sudah diterima. Periksa pembayaran atau koreksi pesanan terlebih dahulu.');
      const fields=source==='BOOKING'
        ?{customer:String(data.customer||'').trim().substring(0,100),phone:String(data.phone||'').trim().substring(0,30),pickup_date:String(data.pickup_date||''),pickup_time:String(data.pickup_time||''),service:String(data.service||'Ambil sendiri'),address:String(data.address||'').trim().substring(0,500),notes:String(data.notes||'').trim().substring(0,1000),items_json:JSON.stringify(normalized.items),subtotal:normalized.subtotal,shipping_fee:shipping,total:total,remaining_amount:total-paid,payment_status:total===paid?'LUNAS':paid>0?'DP DIBAYAR':'BELUM BAYAR'}
        :{customer:String(data.customer||'').trim().substring(0,100),phone:String(data.phone||'').trim().substring(0,30),service:String(data.service||''),order_time:String(data.order_time||''),address:String(data.address||'').trim().substring(0,500),notes:String(data.notes||'').trim().substring(0,1000),items_json:JSON.stringify(normalized.items),subtotal:normalized.subtotal,shipping_fee:shipping,total:total};
      if(!fields.customer)throw new Error('Nama pelanggan wajib diisi.');
      if(source==='BOOKING'&&(!/^\d{4}-\d{2}-\d{2}$/.test(fields.pickup_date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.pickup_time)))throw new Error('Tanggal atau jam booking tidak valid.');
      if(source==='BOOKING'&&['Ambil sendiri','Diantar'].indexOf(fields.service)<0)throw new Error('Metode booking tidak valid.');
      if(source==='BOOKING'&&fields.service==='Diantar'&&!fields.address)throw new Error('Alamat wajib diisi untuk pesanan diantar.');
      Object.keys(fields).forEach(k=>{const col=headers.indexOf(k);if(col>=0)sheet.getRange(row,col+1).setValue(fields[k]);});
      if(source==='BOOKING'){
        const linked=String(get('sales_order_id')||'');
        if(linked){
          const os=ensureOrderSheet(),ov=os.getDataRange().getValues(),oh=ov[0].map(x=>String(x).trim()),oid=oh.indexOf('order_id');
          for(let j=1;j<ov.length;j++)if(String(ov[j][oid])===linked){
            Object.keys({customer:1,phone:1,service:1,order_time:1,address:1,notes:1,items_json:1,subtotal:1,shipping_fee:1,total:1}).forEach(k=>{
              const col=oh.indexOf(k);if(col>=0){let val=fields[k];if(k==='notes')val='Booking tanggal '+fields.pickup_date+(fields.notes?' • '+fields.notes:'');os.getRange(j+1,col+1).setValue(val);}
            });break;
          }
        }
      }
      return {success:true,source:source,id:id,subtotal:normalized.subtotal,total:total,paid_total:paid,remaining_amount:source==='BOOKING'?total-paid:null};
    }
    throw new Error('Pesanan tidak ditemukan.');
  }finally{lock.releaseLock();}
}
function adminDeleteBooking(pin,id){
  cekPIN(pin);id=String(id||'').trim();if(!id)throw new Error('ID booking tidak valid.');
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const sh=ensureBookingSheet_(),v=sh.getDataRange().getValues(),h=v[0].map(x=>String(x).trim()),idCol=h.indexOf('booking_id');
    for(let i=1;i<v.length;i++)if(String(v[i][idCol]).trim()===id){
      const salesCol=h.indexOf('sales_order_id'),linked=salesCol>=0?String(v[i][salesCol]||''):'';
      sh.deleteRow(i+1);
      return {success:true,booking_id:id,kept_sales_record:!!linked};
    }
    throw new Error('Booking tidak ditemukan.');
  }finally{lock.releaseLock();}
}
