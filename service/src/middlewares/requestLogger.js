/**
 * @file requestLogger.js
 * @description Middleware que identifica e registra o início e a conclusão das requisições HTTP.
 */

const {v4: uuidv4} = require('uuid')
const {logger} = require('../logger')

/**
 * Registra a entrada da requisição e registra a duração e o status na resposta.
 * @param {import('express').Request} req - Requisição HTTP recebida.
 * @param {import('express').Response} res - Resposta HTTP associada à requisição.
 * @param {import('express').NextFunction} next - Próximo middleware da cadeia.
 * @returns {void} Prossegue para a próxima etapa após configurar os logs.
 */
function requestLogger(req, res, next) {
  const start = process.hrtime.bigint()
  const requestId = uuidv4()

  req.requestId = requestId
  res.setHeader('X-Request-Id', requestId)

  const baseInfo = {
    requestId,
    method: req.method,
    route: req.originalUrl || req.url,
    url: req.originalUrl || req.url,
    userId: req.user?.id,
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  }

  logger.log({level: 'info', message: 'HTTP request started', ...baseInfo})

  res.on('finish', () => {
    const end = process.hrtime.bigint()
    const durationMs = Number(end - start) / 1_000_000

    const status = res.statusCode
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info'

    const finishInfo = {
      ...baseInfo,
      statusCode: status,
      durationMs: Number(durationMs.toFixed(2)),
      contentLength: res.getHeader('content-length'),
    }

    logger.log({level, message: 'HTTP request completed', ...finishInfo})
  })

  next()
}

module.exports = {requestLogger}
