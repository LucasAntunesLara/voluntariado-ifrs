/**
 * @file authRoutes.test.js
 * @description Testes de integração das rotas de autenticação e do tratamento de requisições.
 */

const bcrypt = require('bcryptjs')
const request = require('supertest')

jest.mock('uuid', () => ({
  v4: () => 'integration-test-request-id',
}))

jest.mock('../../src/config/database', () => ({
  user: {
    findUnique: jest.fn(),
  },
}))

jest.mock('../../src/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    log: jest.fn(),
  },
}))

process.env.JWT_SECRET = 'integration-test-secret'

const database = require('../../src/config/database')
const {logger} = require('../../src/logger')
const app = require('../../src/app')

const user = {
  id: 17,
  name: 'Administrador de teste',
  email: 'admin@ifrs.edu.br',
  role: 'admin',
}
const password = 'senha-de-teste'

describe('POST /auth/login', () => {
  beforeEach(async () => {
    jest.clearAllMocks()
    database.user.findUnique.mockResolvedValue({
      ...user,
      password: await bcrypt.hash(password, 10),
    })
  })

  test('returns a JWT session for valid credentials', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({email: user.email, password})

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({user})
    expect(response.body.token).toEqual(expect.any(String))
    expect(response.body.user).not.toHaveProperty('password')
    expect(database.user.findUnique).toHaveBeenCalledWith({
      where: {email: user.email},
      select: {
        id: true,
        name: true,
        email: true,
        password: true,
        role: true,
      },
    })
    expect(logger.log).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 'info',
        message: 'HTTP request completed',
        method: 'POST',
        url: '/auth/login',
        statusCode: 200,
        durationMs: expect.any(Number),
      }),
    )
  })

  test('returns 401 and logs a warning for invalid credentials', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({email: user.email, password: 'senha-incorreta'})

    expect(response.status).toBe(401)
    expect(response.body).toEqual({error: 'Credenciais inválidas.'})
    expect(logger.log).toHaveBeenCalledWith(
      expect.objectContaining({level: 'warn', statusCode: 401}),
    )
  })

  test('returns 400 when required fields are missing', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({email: user.email})

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      error: 'E-mail e senha são obrigatórios.',
    })
  })

  test('returns 500 and logs an error when persistence fails', async () => {
    database.user.findUnique.mockRejectedValue(
      new Error('Database unavailable'),
    )

    const response = await request(app)
      .post('/auth/login')
      .send({email: user.email, password})

    expect(response.status).toBe(500)
    expect(response.body).toEqual({error: 'Database unavailable'})
    expect(logger.log).toHaveBeenCalledWith(
      expect.objectContaining({level: 'error', statusCode: 500}),
    )
  })

  test('logs a 404 warning for an unknown route', async () => {
    const response = await request(app).get('/rota-desconhecida')

    expect(response.status).toBe(404)
    expect(logger.log).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 'warn',
        message: 'HTTP request completed',
        statusCode: 404,
        route: '/rota-desconhecida',
      }),
    )
  })
})
