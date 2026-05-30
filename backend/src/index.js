require('dotenv').config();

const express = require('express');
const cors = require('cors');

const authRouter = require('./routes/auth');
const usersRouter = require('./routes/users');
const snippetsRouter = require('./routes/snippets');
const assignmentsRouter = require('./routes/assignments');
const commentsRouter = require('./routes/comments');
const verdictsRouter = require('./routes/verdicts');
const notificationsRouter = require('./routes/notifications');
const errorHandler = require('./middleware/errorHandler');

const app = express();

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'codeboard-api' });
});

app.use('/auth', authRouter);
app.use('/users', usersRouter);
app.use('/snippets/:id/assignments', assignmentsRouter);
app.use('/snippets/:id/comments', commentsRouter);
app.use('/snippets/:id/verdict', verdictsRouter);
app.use('/snippets', snippetsRouter);
app.use('/notifications', notificationsRouter);

app.use(errorHandler);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`CodeBoard API running on port ${PORT}`);
});

