/**
 * @file dashboardModel.js
 * @description Consultas agregadas para os indicadores do painel.
 */

const db = require('../config/database')

class DashboardModel {
  /**
   * Calcula os indicadores agregados exibidos no painel.
   * @returns {Promise<{activeCampaigns: number, totalVolunteersRegistered: number}>}
   * Quantidade de eventos ativos e de contas de voluntários cadastradas.
   */
  async getSummary() {
    const [activeCampaigns, totalVolunteersRegistered] = await Promise.all([
      db.event.count({where: {date: {gte: new Date()}}}),
      db.volunteer.count({where: {user: {role: 'volunteer'}}}),
    ])

    return {activeCampaigns, totalVolunteersRegistered}
  }
}

module.exports = new DashboardModel()
