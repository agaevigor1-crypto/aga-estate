import { randomBytes, randomUUID } from 'node:crypto';
import { classify } from './catalog.mjs';
import { districts, normalizePhone } from './dialog.mjs';
import { housingType } from './listing-tags.mjs';
import { SiteError } from './site-publish.mjs';

const agency = '+998887519999';
const deals = {sale:'Продажа', rent:'Аренда'};
const types = {apartment:'Квартира', newbuild:'Новостройка', house:'Частный дом', commercial:'Коммерческое помещение'};
const labels = {
  deal_type:'Сделка', category:'Категория', price:'Цена в USD', area:'Площадь в м²',
  rooms:'Комнат', floor:'Этаж и этажность (3/9)', title:'Заголовок', seller_phone:'Телефон +998',
  description:'Описание',
};
const token = () => randomBytes(8).toString('hex');
const apartment = data => ['apartment','newbuild'].includes(data.category);

function decimal(value) {
  const number = String(value ?? '').trim().replace(',', '.');
  return /^\d{1,14}(?:\.\d{1,2})?$/.test(number) && Number(number) > 0 ? number : '';
}

function floors(value) {
  const match = String(value).match(/^(\d{1,2})\s*\/\s*(\d{1,2})$/);
  if (!match || +match[2] < 1 || +match[1] > +match[2]) return null;
  return {floor:match[1], total_floors:match[2]};
}

export function siteListing(source) {
  const v = source.values;
  const description = v.raw || v.description || '';
  const parsed = v.raw && classify(v.raw, 0);
  const type = {Квартира:'apartment', 'Частный дом':'house', Офис:'commercial'}[v.kind];
  const isNew = housingType(description) === 'новостройки';
  return {
    title:'', district:v.district, landmark:v.landmark || '', description,
    deal_type: {Продажа:'sale', Аренда:'rent'}[v.deal] || '',
    category: isNew && (!type || type === 'apartment') ? 'newbuild' : type || '',
    area:decimal(v.area || parsed?.area), price:decimal(v.price),
    rooms:String(v.rooms || parsed?.rooms || ''), seller_phone:agency,
    ...floors(v.floor),
  };
}

function missing(data) {
  for (const field of ['deal_type','category','price','area']) if (!data[field]) return field;
  if (apartment(data) && !data.rooms) return 'rooms';
  if (apartment(data) && !data.floor) return 'floor';
  return null;
}

function editField(data, field, value) {
  if (field === 'floor') {
    const pair = floors(value);
    if (!pair) return false;
    Object.assign(data, pair);
    return true;
  }
  if (typeof value !== 'string') return false;
  if (field === 'seller_phone') value = normalizePhone(value) || '';
  if (field === 'price' || field === 'area') value = decimal(value);
  if (!value || !Object.hasOwn(labels, field)) return false;
  if (field === 'seller_phone' && !/^\+998\d{9}$/.test(value)) return false;
  if (field === 'rooms' && !/^(?:[1-9]|1\d|20)$/.test(value)) return false;
  if (field === 'description' && value.length > 3500) return false;
  if (field === 'title' && value.length > 120) return false;
  if (field === 'category' && !Object.hasOwn(types, value)) return false;
  if (field === 'deal_type' && !Object.hasOwn(deals, value)) return false;
  data[field] = value;
  return true;
}

function payload(data) {
  const title = data.title || [deals[data.deal_type], types[data.category], data.district].join(' · ');
  return {...data, title};
}

function summary(editor) {
  const data = payload(editor.data);
  return [
    'На сайт A.G.A ESTATE', data.title,
    [deals[data.deal_type], types[data.category], data.district, data.landmark].filter(Boolean).join(' · '),
    [data.price + ' USD', data.area + ' м²', data.rooms && data.rooms + ' комн.',
      data.floor && 'этаж ' + data.floor + '/' + data.total_floors].filter(Boolean).join(' · '),
    'Фото · ' + editor.count + '\nТелефон на сайте · ' + data.seller_phone,
    'Проверьте описание и контакты перед публикацией.',
  ].join('\n');
}

export const siteButton = id => ({text:'🌐 На сайт', callback_data:'site:' + id});

export function siteOwner(admin, owner) {
  return /^[1-9][0-9]*$/.test(admin) && owner === admin ? admin : null;
}

export function createSiteDialog({db, owner, send, getState, getSubmission, publish}) {
  db.exec('CREATE TABLE IF NOT EXISTS site_publications (source TEXT PRIMARY KEY, id TEXT UNIQUE, listing TEXT, photos TEXT, done INTEGER DEFAULT 0)');
  const getJob = db.prepare('SELECT * FROM site_publications WHERE source=?');
  const insertJob = db.prepare('INSERT INTO site_publications (source,id,listing,photos) VALUES (?,?,?,?)');
  const complete = db.prepare('UPDATE site_publications SET done=1 WHERE source=?');
  const key = 'site-editor:' + owner;
  const load = () => JSON.parse(db.prepare('SELECT value FROM meta WHERE key=?').get(key)?.value || 'null');
  const clear = () => db.prepare('DELETE FROM meta WHERE key=?').run(key);
  const save = editor => db.prepare('INSERT OR REPLACE INTO meta VALUES(?,?)').run(key,JSON.stringify(editor));
  const reply = (message, rows) => send(owner,message, rows && {inline_keyboard:rows}, true);
  const done = id => reply('Опубликовано на сайте · https://www.agaestate.uz/property/' + id);

  function sourceFor(ref) {
    if (ref.startsWith('own:')) {
      const current = getState(owner);
      if (current.stage === 'review' && current.rev === ref.slice(4)) return current;
    } else if (ref.startsWith('row:')) {
      const row = getSubmission(ref.slice(4));
      if (row && ['pending','published','publish_uncertain'].includes(row.status)) return JSON.parse(row.state);
    }
    return null;
  }

  async function render(editor, error = '') {
    editor.rev = token();
    save(editor);
    const button = (text, action) => ({text, callback_data:'site:' + editor.rev + ':' + action});
    const cancel = button('Отмена','cancel');
    const rows = [];
    let message;
    if (editor.field === 'edit') {
      message = 'Что изменить для сайта?';
      const keys = Object.keys(labels);
      for (let i=0; i<keys.length; i+=2) rows.push(keys.slice(i,i+2).map(k => button(labels[k],'edit.' + k)));
      rows.push([button('Назад','back')]);
    } else if (editor.field) {
      const choices = {category:types, deal_type:deals}[editor.field];
      message = (choices ? 'Выберите' : 'Введите') + ' · ' + labels[editor.field];
      if (choices) {
        for (const [value,label] of Object.entries(choices)) rows.push([button(label,'pick.' + value)]);
      }
      if (editor.field === 'seller_phone') rows.push([button('Телефон агентства','agency')]);
      if (!missing(editor.data)) rows.push([button('Назад','back')]);
    } else {
      if (editor.data.description) await reply('Описание для сайта\n\n' + editor.data.description);
      message = summary(editor);
      rows.push([button(editor.locked ? 'Проверить и повторить' : 'Опубликовать на сайте','confirm')]);
      if (!editor.locked) rows.push([button('Изменить для сайта','edit')]);
    }
    rows.push([cancel]);
    return reply(error + message, rows);
  }

  async function open(ref) {
    const source = sourceFor(ref);
    if (!source) return reply('Предпросмотр устарел. Откройте объявление снова.');
    if (!publish) return reply('На компьютере бота нужно настроить вход модератора сайта через configure-site.ps1.');
    if (source.values.kind === 'Участок') return reply('На сайте пока нет категории для участка.');
    if (!districts.includes(source.values.district)) return reply('Сначала выберите район в объявлении.');
    if (!source.photos?.length) return reply('Для сайта нужно фото. Добавьте его через редактирование объявления.');
    const job = getJob.get(source.siteKey || source.rev);
    if (job?.done) return done(job.id);
    if (job && job.photos !== JSON.stringify(source.photos)) {
      return reply('Фотографии изменились после попытки отправки. Проверьте карточку в кабинете перед новой подачей.');
    }
    const data = job ? JSON.parse(job.listing) : siteListing(source);
    return render({ref, data, field:missing(data), count:source.photos.length, locked:Boolean(job)});
  }

  async function confirm(editor, source) {
    if (editor.field || missing(editor.data)) return reply('Сначала заполните и проверьте карточку.');
    const key = source.siteKey || source.rev;
    let job = getJob.get(key);
    if (job?.done) return done(job.id);
    if (!job) {
      insertJob.run(key,randomUUID(),JSON.stringify(payload(editor.data)),JSON.stringify(source.photos));
      job = getJob.get(key);
    }
    if (job.photos !== JSON.stringify(source.photos) || job.listing !== JSON.stringify(payload(editor.data))) {
      return reply('Данные изменились. Откройте карточку заново.');
    }
    // Persist the ID before the first network call, including across a restart.
    editor.locked = true;
    save(editor);
    try {
      await publish({id:job.id, listing:JSON.parse(job.listing), photos:JSON.parse(job.photos)});
    } catch (error) {
      const reason = error instanceof SiteError ? error.message : 'Не удалось подтвердить публикацию.';
      return render(editor,reason + '\nПовтор сохранит номер карточки.\n\n');
    }
    complete.run(key);
    clear();
    return done(job.id);
  }

  return async function handleSite(update) {
    const callback = update.callback_query;
    const message = callback?.message || update.message;
    const action = callback?.data || '';
    const siteClick = action.startsWith('site:');
    const sender = callback ? callback.from : message?.from;
    const siteCommand = !callback && message?.text?.trim() === '/site';
    if (!owner || message?.chat?.type !== 'private' || String(message.chat.id) !== owner || String(sender?.id) !== owner) {
      return siteClick || siteCommand;
    }
    if (siteClick && /^site:(own|row):/.test(action)) {
      clear();
      return open(action.slice(5));
    }
    const editor = load();
    const text = callback ? undefined : message.text?.trim();
    if (siteCommand) {
      clear();
      const current = getState(owner);
      if (current.stage === 'review') await open('own:' + current.rev);
      else if (current.stage === 'sent') await open('row:' + current.submissionId);
      else await reply('Создайте или перешлите объявление и выберите «Предпросмотр» → «🌐 На сайт».',
        [[{text:'Подготовить объявление',url:'https://t.me/AGA_Estate_Publisher_01_bot?start=submit'}]]);
      return true;
    }
    if (!siteClick && (!editor || callback || text?.startsWith('/') || text === 'Главное меню')) {
      if (editor) clear();
      return false;
    }
    if (!editor || (siteClick && action.split(':')[1] !== editor.rev)) {
      await reply('Кнопка устарела. Используйте последний предпросмотр.');
      return true;
    }
    const source = sourceFor(editor.ref);
    const command = action.split(':')[2];
    if (!source || command === 'cancel') {
      clear();
      await reply(source ? 'Отправка отменена.' : 'Заявка изменилась. Откройте её снова.');
      return true;
    }
    if (!publish) {
      clear();
      await reply('Нет подключения к сайту. Проверьте настройки модератора.');
      return true;
    }
    if (command === 'confirm') {
      await confirm(editor,source);
      return true;
    }
    if (editor.locked) {
      await render(editor);
      return true;
    }
    if (command === 'edit' && !editor.field) editor.field = 'edit';
    else if (command === 'back') editor.field = missing(editor.data);
    else if (editor.field === 'edit' && command?.startsWith('edit.') && Object.hasOwn(labels,command.slice(5))) {
      editor.field = command.slice(5);
    } else {
      const value = command === 'agency' ? agency : command?.startsWith('pick.') ? command.slice(5) : text;
      if (!editor.field || !editField(editor.data,editor.field,value)) {
        await render(editor,'Проверьте значение.\n');
        return true;
      }
      editor.field = missing(editor.data);
    }
    await render(editor);
    return true;
  };
}
