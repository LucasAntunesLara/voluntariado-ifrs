require('dotenv').config()

const {app, logger} = require('./src/app')
const PORT = Number(process.env.PORT) || 3000

app.listen(PORT, () => {
  logger.info('Servidor iniciado com sucesso', {
    route: '/',
    url: `http://localhost:${PORT}`,
  })
})
