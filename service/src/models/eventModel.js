const db = require('../config/database')

class EventModel {
  /**
   * Insere um evento no banco de dados.
   * @param {Object} data - Dados do evento: título, descrição, local, data e limite de voluntários.
   * @returns {Promise<number>} Identificador do evento criado.
   */
  static async create(data) {
    const {title, description, location, date, max_volunteers} = data
    const event = await db.event.create({
      data: {
        title,
        description,
        location,
        date: new Date(date),
        max_volunteers,
      },
      select: {id: true},
    })

    return event.id
  }

  /**
   * Busca um evento pelo identificador.
   * @param {number|string} id - Identificador do evento.
   * @returns {Promise<Object|undefined>} Evento encontrado ou undefined se não existir.
   */
  static async findById(id) {
    return (
      (await db.event.findUnique({where: {id: Number(id)}})) || undefined
    )
  }

  /**
   * Busca todos os eventos ordenados por data, incluindo a contagem de inscrições aprovadas.
   * @returns {Promise<Array<Object>>} Lista de eventos com o total de voluntários aprovados.
   */
  static async findAll() {
    const events = await db.event.findMany({
      orderBy: {date: 'asc'},
      include: {
        _count: {
          select: {
            event_volunteers: {where: {status: 'approved'}},
          },
        },
      },
    })

    return events.map(({_count, ...event}) => ({
      ...event,
      volunteers_count: _count.event_volunteers,
    }))
  }

  /**
   * Atualiza os dados de um evento.
   * @param {number|string} id - Identificador do evento.
   * @param {Object} data - Novos dados do evento: título, descrição, local, data e limite de voluntários.
   * @returns {Promise<number>} Número de linhas afetadas.
   */
  static async update(id, data) {
    const {title, description, location, date, max_volunteers} = data
    const result = await db.event.updateMany({
      where: {id: Number(id)},
      data: {
        title,
        description,
        location,
        date: new Date(date),
        max_volunteers,
      },
    })

    return result.count
  }

  /**
   * Exclui um evento pelo identificador.
   * @param {number|string} id - Identificador do evento.
   * @returns {Promise<number>} Número de linhas removidas.
   */
  static async delete(id) {
    const result = await db.event.deleteMany({where: {id: Number(id)}})
    return result.count
  }
}

module.exports = EventModel
