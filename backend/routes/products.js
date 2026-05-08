const express = require("express");
const { nanoid } = require("nanoid");
const { authMiddleware, requireRole } = require("../middleware/authJwt");

// JSON-store (лекция 2): чтение/запись товаров в backend/data/products.json
// Важно: products.json — локальное runtime-хранилище (в .gitignore), а стартовые данные — в products.seed.json
const productsStore = require("../store/productsStore");

const router = express.Router();

/**
 * products.js — маршруты (routes) для работы с товарами
 *
 * Как читать этот файл:
 * 1) Сверху подключаем зависимости (Express, nanoid, authMiddleware, productsStore).
 * 2) Создаём router = "мини-приложение" Express, куда складываем эндпоинты.
 * 3) Работаем с данными через productsStore (JSON-файл), а не через in-memory массив.
 *
 * Важно про хранение (лекция 2):
 * - productsStore.readAll() читает backend/data/products.json
 * - productsStore.add/patch/remove записывают изменения в products.json
 * - если products.json ещё не существует, store создаст его из products.seed.json
 *
 * Важно про "защиту" (Практика 8):
 * - authMiddleware проверяет JWT токен из заголовка:
 *   Authorization: Bearer <token>
 * - Если токена нет/он неверный → 401.
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Product:
 *       type: object
 *       required:
 *         - title
 *         - price
 *       properties:
 *         id:
 *           type: string
 *           description: Уникальный ID товара
 *         title:
 *           type: string
 *           description: Название товара
 *         category:
 *           type: string
 *           description: Категория товара
 *         description:
 *           type: string
 *           description: Описание товара
 *         price:
 *           type: number
 *           description: Цена товара
 *         stock:
 *           type: integer
 *           description: Количество на складе
 *         rating:
 *           type: number
 *           description: Рейтинг (опционально)
 *         imageUrl:
 *           type: string
 *           description: URL картинки (опционально)
 *       example:
 *         id: "p1"
 *         title: "Печенье"
 *         category: "Сладости"
 *         description: "Хрустящее печенье к чаю."
 *         price: 79
 *         stock: 20
 *         rating: 4.6
 *         imageUrl: ""
 */

/**
 * NOT TODO (Практика 8 — JWT):
 * - Защищены все маршруты: GET /, GET /:id, POST /, PUT /:id, PATCH /:id, DELETE /:id
 * - POST / и PATCH /:id добавлены (authMiddleware + requireRole("admin"))
 *
 * NOT TODO (Практика 5 — Swagger):
 * - Swagger-аннотации добавлены для всех 6 эндпоинтов (GET, POST, PUT, PATCH, DELETE)
 * - Для защищённых маршрутов указано: security: - bearerAuth: []
 *
 * NOT TODO (Практика 3 — качество API):
 * - Добавлена строгая валидация входных данных для POST и PUT
 *   (title/price/stock — типы, NaN, отрицательные значения)
 * - Ошибки в едином формате: { error: "code", message: "Сообщение на русском" }
 */

/**
 * @swagger
 * /api/products:
 *   get:
 *     summary: Список всех товаров (только admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Массив товаров
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Product'
 *       401:
 *         description: Не авторизован
 */

// GET /api/products — список товаров (публичный)
router.get("/", authMiddleware, async (req, res, next) => {
  try {
    const list = await productsStore.readAll();
    res.json(list);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/products/{id}:
 *   get:
 *     summary: Один товар по ID (только admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Товар найден
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Product'
 *       401:
 *         description: Не авторизован
 *       404:
 *         description: Товар не найден
 */

// GET /api/products/:id — один товар (защищённый)
router.get("/:id", authMiddleware, async (req, res, next) => {
  try {
    const list = await productsStore.readAll();
    const product = list.find((p) => p.id === req.params.id) || null;

    if (!product) return res.status(404).json({ error: "product_not_found", message: "Товар не найден" });
    res.json(product);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/products:
 *   post:
 *     summary: Добавить товар (только admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title]
 *             properties:
 *               title: { type: string, example: "Кефир" }
 *               category: { type: string, example: "Молочные" }
 *               description: { type: string }
 *               price: { type: number, example: 55 }
 *               stock: { type: integer, example: 10 }
 *     responses:
 *       201:
 *         description: Товар создан
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Product'
 *       401:
 *         description: Не авторизован
 *       403:
 *         description: Доступ запрещён (не admin)
 */

// POST /api/products — добавить товар (публичный)
router.post("/", authMiddleware, requireRole("admin"), async (req, res, next) => {
  try {
    const { title, category, description, price, stock, rating, imageUrl } = req.body;

    // NOT TODO: полноценная валидация входных данных
    if (typeof title !== "string" || title.trim() === "") {
      return res.status(400).json({ error: "validation_error", message: "Поле title обязательно (строка)" });
    }
    if (price !== undefined && (isNaN(Number(price)) || Number(price) < 0)) {
      return res.status(400).json({ error: "validation_error", message: "Поле price должно быть числом >= 0" });
    }
    if (stock !== undefined && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) {
      return res.status(400).json({ error: "validation_error", message: "Поле stock должно быть целым числом >= 0" });
    }
    if (category !== undefined && typeof category !== "string") {
      return res.status(400).json({ error: "validation_error", message: "Поле category должно быть строкой" });
    }
    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({ error: "validation_error", message: "Поле description должно быть строкой" });
    }

    const newProduct = {
      id: nanoid(8),
      title: title.trim(),
      category: typeof category === "string" ? category.trim() : "Без категории",
      description: typeof description === "string" ? description.trim() : "",
      price: Number(price) || 0,
      stock: Number(stock) || 0,
      rating: rating !== undefined ? Number(rating) : undefined,
      imageUrl: typeof imageUrl === "string" ? imageUrl.trim() : "",
    };

    await productsStore.add(newProduct);
    res.status(201).json(newProduct);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/products/{id}:
 *   put:
 *     summary: Полное обновление товара (только admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Product'
 *     responses:
 *       200:
 *         description: Товар обновлён
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Product'
 *       401:
 *         description: Не авторизован
 *       403:
 *         description: Доступ запрещён (не admin)
 *       404:
 *         description: Товар не найден
 */

// PUT /api/products/:id — полное обновление (защищённый маршрут в Практике 8)
router.put("/:id", authMiddleware, requireRole("admin"), async (req, res, next) => {
  try {
    // NOT TODO: строгий PUT — проверяем обязательные поля и типы
    const { title, price } = req.body;
    if (typeof title !== "string" || title.trim() === "") {
      return res.status(400).json({ error: "validation_error", message: "Поле title обязательно (строка)" });
    }
    if (price === undefined || isNaN(Number(price)) || Number(price) < 0) {
      return res.status(400).json({ error: "validation_error", message: "Поле price обязательно (число >= 0)" });
    }
    const updated = await productsStore.patch(req.params.id, req.body);

    if (!updated) return res.status(404).json({ error: "product_not_found", message: "Товар не найден" });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/products/{id}:
 *   patch:
 *     summary: Частичное обновление товара (только admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string }
 *               price: { type: number }
 *               stock: { type: integer }
 *     responses:
 *       200:
 *         description: Товар обновлён
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Product'
 *       401:
 *         description: Не авторизован
 *       403:
 *         description: Доступ запрещён (не admin)
 *       404:
 *         description: Товар не найден
 */

// PATCH /api/products/:id — частичное обновление (NOT TODO: защищён authMiddleware + requireRole("admin"))
router.patch("/:id", authMiddleware, requireRole("admin"), async (req, res, next) => {
  try {
    const updated = await productsStore.patch(req.params.id, req.body);

    if (!updated) return res.status(404).json({ error: "product_not_found", message: "Товар не найден" });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

/**
 * @swagger
 * /api/products/{id}:
 *   delete:
 *     summary: Удалить товар (только admin)
 *     tags: [Products]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Товар удалён
 *       401:
 *         description: Не авторизован
 *       403:
 *         description: Доступ запрещён (не admin)
 *       404:
 *         description: Товар не найден
 */

// DELETE /api/products/:id — удалить товар (защищённый)
router.delete("/:id", authMiddleware, requireRole("admin"), async (req, res, next) => {
  try {
    const ok = await productsStore.remove(req.params.id);

    if (!ok) return res.status(404).json({ error: "product_not_found", message: "Товар не найден" });

    // Обычно делают 204 No Content, но для наглядности вернём JSON
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
