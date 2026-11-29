/**
 * @file userModel.js
 * @description Modelo de dados para operações de usuários com Prisma.
 */
const db = require('../config/database')

class UserModel {
  /**
   * Busca um usuário pelo endereço de e-mail.
   * @param {string} email - E-mail do usuário.
   * @returns {Promise<Object|null>} Dados do usuário ou nulo.
   */
  async findByEmail(email) {
    return db.user.findUnique({
      where: {email},
      select: {id: true, name: true, email: true, password: true, role: true},
    })
  }

  /**
   * Busca os dados públicos do perfil de uma conta pelo identificador.
   * @param {number|string} id - Identificador do usuário.
   * @returns {Promise<Object|null>} Perfil encontrado ou null se a conta não existir.
   */
  async findProfileById(id) {
    const user = await db.user.findUnique({
      where: {id: Number(id)},
      select: {id: true, name: true, email: true, role: true, created_at: true},
    })

    if (!user) return null
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.created_at,
    }
  }

  /**
   * Atualiza o nome e o e-mail de uma conta dentro de uma transação.
   * @param {number|string} id - Identificador do usuário.
   * @param {{name: string, email: string}} profile - Dados atualizados do perfil.
   * @returns {Promise<void>} Conclui após confirmar a transação.
   * @throws {Error} Com status 404 se a conta não existir; repassa falhas de banco de dados.
   */
  async updateProfile(id, {name, email}) {
    await db.$transaction(async transaction => {
      const user = await transaction.user.findUnique({
        where: {id: Number(id)},
        select: {id: true},
      })
      if (!user) {
        const error = new Error('Conta não encontrada.')
        error.status = 404
        throw error
      }

      await transaction.user.update({where: {id: user.id}, data: {name, email}})
    })
  }

  /**
   * Exclui uma conta pelo identificador.
   * @param {number|string} id - Identificador do usuário.
   * @returns {Promise<boolean>} Indica se uma conta foi removida.
   */
  async deleteAccount(id) {
    const result = await db.user.deleteMany({where: {id: Number(id)}})
    return result.count > 0
  }

  /**
   * Cria uma conta de voluntário e seu cadastro complementar em uma transação.
   * @param {Object} volunteer - Dados da conta e do cadastro de voluntário.
   * @param {string} volunteer.name - Nome do voluntário.
   * @param {string} volunteer.email - E-mail da conta.
   * @param {string} volunteer.phone - Telefone do voluntário.
   * @param {string} volunteer.password - Hash da senha.
   * @param {string} [volunteer.courseOrAffiliation='Comunidade Externa'] - Curso ou vínculo.
   * @returns {Promise<{id: number, name: string, email: string, role: 'volunteer'}>}
   * Dados básicos da conta criada.
   */
  async createVolunteer({
    name,
    email,
    phone,
    password,
    courseOrAffiliation = 'Comunidade Externa',
  }) {
    return db.user.create({
      data: {
        name,
        email,
        password,
        role: 'volunteer',
        volunteer: {
          create: {
            phone,
            course_or_affiliation: courseOrAffiliation,
          },
        },
      },
      select: {id: true, name: true, email: true, role: true},
    })
  }

  /**
   * Cria uma conta com papel de administrador.
   * @param {{name: string, email: string, password: string}} admin - Dados da conta; senha já processada.
   * @returns {Promise<{id: number, name: string, email: string, role: 'admin'}>}
   * Dados básicos da conta criada.
   */
  async createAdmin({name, email, password}) {
    return db.user.create({
      data: {name, email, password, role: 'admin'},
      select: {id: true, name: true, email: true, role: true},
    })
  }
}

module.exports = new UserModel()
