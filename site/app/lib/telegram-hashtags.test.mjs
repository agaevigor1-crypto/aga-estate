import test from "node:test";
import assert from "node:assert/strict";
import { detectRooms, roomHashtag, withRoomHashtag, telegramListingPreview } from "./telegram-hashtags.ts";

test("recognizes labels, titles and three-part layouts", () => {
  for (const text of ["Срочно 3х ком. квартира", "Комнат 3", "3-комнатная квартира", "3/2/5"]) {
    assert.equal(detectRooms(text), 3, text);
  }
  assert.equal(detectRooms("Этаж 2/5"), null);
  assert.equal(detectRooms("Комнат 2\n3-комнатная квартира"), null);
  assert.equal(detectRooms("Комнат 2\nКомнат 3"), null);
});

test("replaces old room tags without duplicating other tags", () => {
  const text = "Комнат 3\n#Ташкент #2комнаты@orient_luxury_uz";
  const result = withRoomHashtag(text);
  assert.equal(result, "Комнат 3\n#Ташкент\n\n#3комнаты@orient_luxury_uz");
  assert.equal(withRoomHashtag(result), result);
  assert.equal(withRoomHashtag("Этаж 2/5"), "Этаж 2/5");
});

test("validates counts and channel names", () => {
  assert.equal(roomHashtag(1), "#1комната@orient_luxury_uz");
  assert.equal(roomHashtag(5), "#5комнат@orient_luxury_uz");
  assert.equal(roomHashtag(11), "#11комнат@orient_luxury_uz");
  assert.equal(roomHashtag(0), null);
  assert.equal(roomHashtag(3, "bad@channel"), null);
});

test("structured preview uses the selected room count", () => {
  const preview = telegramListingPreview({ title: "Квартира", district: "Мирабад", price: "90000", rooms: "2", area: "65", floor: "3", total_floors: "9", description: "Светлая" });
  assert.match(preview, /Цена: 90000 USD/);
  assert.match(preview, /#2комнаты@orient_luxury_uz$/);
});
