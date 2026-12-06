import app from './index.js';

const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => {
  console.log(`DSA Step Lab listening at http://localhost:${port}`);
});
