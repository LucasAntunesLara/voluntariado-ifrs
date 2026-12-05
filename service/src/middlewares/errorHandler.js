/**
 * @file errorHandler.js
 * @description Middleware final responsável por registrar e responder a erros da aplicação.
 */

const {logger} = require('../logger')

/**
 * Registra o erro da requisição e envia uma resposta JSON padronizada.
 * @param {Error & {status?: number, statusCode?: number}} err - Erro ocorrido durante o processamento.
 * @param {import('express').Request} req - Requisição HTTP associada ao erro.
 * @param {import('express').Response} res - Resposta HTTP usada para encerrar a requisição.
 * @param {import('express').NextFunction} next - Próximo middleware da cadeia.
 * @returns {void} Encerra a resposta HTTP com o status apropriado.
 */
function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500

  const logPayload = {
    requestId: req.requestId,
    method: req.method,
    route: req.originalUrl || req.url,
    url: req.originalUrl || req.url,
    statusCode: status,
    userId: req.user?.id,
    stack: err.stack,
    name: err.name,
  }

  const level = status >= 500 ? 'error' : 'warn'
  logger.log({level, message: 'request:error', ...logPayload})

  res.status(status).json({
    error: status >= 500 ? 'Internal Server Error' : err.message || 'Error',
    requestId: req.requestId,
  })
}
module.exports = {errorHandler}
