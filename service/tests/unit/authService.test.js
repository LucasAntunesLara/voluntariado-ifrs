/**
 * @file authService.test.js
 * @description Testes unitários das regras de autenticação do serviço de usuários.
 */

const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')

jest.mock('../../src/models/userModel', () => ({
  findByEmail: jest.fn(),
}))

const userModel = require('../../src/models/userModel')
const authService = require('../../src/services/authService')

const password = 'senha-de-teste'
const user = {
  id: 7,
  name: 'Voluntário de teste',
  email: 'voluntario@ifrs.edu.br',
  role: 'volunteer',
}

describe('AuthService.authenticate', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = 'unit-test-secret'
  })

  beforeEach(async () => {
    jest.clearAllMocks()
    userModel.findByEmail.mockResolvedValue({
      ...user,
      password: await bcrypt.hash(password, 10),
    })
  })

  test('creates a JWT session for valid credentials', async () => {
    const result = await authService.authenticate(user.email, password)

    expect(result.user).toEqual(user)
    expect(result.token).toEqual(expect.any(String))
    expect(jwt.verify(result.token, process.env.JWT_SECRET)).toMatchObject({
      id: user.id,
      email: user.email,
      role: user.role,
    })
    expect(userModel.findByEmail).toHaveBeenCalledWith(user.email)
  })

  test('rejects credentials when the account does not exist', async () => {
    userModel.findByEmail.mockResolvedValue(null)

    await expect(
      authService.authenticate(user.email, password),
    ).rejects.toMatchObject({
      status: 401,
      message: 'Credenciais inválidas.',
    })
  })

  test('rejects credentials when the password is incorrect', async () => {
    await expect(
      authService.authenticate(user.email, 'senha-incorreta'),
    ).rejects.toMatchObject({
      status: 401,
      message: 'Credenciais inválidas.',
    })
  })
})
