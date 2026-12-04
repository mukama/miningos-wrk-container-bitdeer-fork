'use strict'

const net = require('net')
const { Aedes } = require('aedes')
const WrkRack = require('@tetherto/miningos-tpl-wrk-container/workers/rack.container.wrk')
const Container = require('./container')
const async = require('async')

const DEFAULT_MQTT_PORT = 10883

class WrkContainerRack extends WrkRack {
  _start (cb) {
    async.series([
      next => { super._start(next) },
      async () => {
        this.aedes = await Aedes.createBroker()
        this.mqttServer = net.createServer(this.aedes.handle)
        this.mqttServer.listen({ host: '0.0.0.0', port: this.ctx.mqttPort || DEFAULT_MQTT_PORT })
      },
      (next) => {
        this.miningosThgWriteCalls_0.whitelistActions([
          ['setTankEnabled', 1],
          ['setAirExhaustEnabled', 1],
          ['resetAlarm', 1],
          ['setTemperatureSettings', 2]
        ])
        next()
      }
    ], cb)
  }

  _stop (cb) {
    this.mqttServer?.close()
    this.aedes?.close()
    super._stop(cb)
  }

  getThingType () {
    return super.getThingType() + '-bd'
  }

  selectThingInfo (thg) {
    return {
      containerId: thg.opts?.containerId
    }
  }

  getThingTags () {
    return ['bitdeer']
  }

  getSpecTags () {
    return ['container']
  }

  async collectThingSnap (thg) {
    return thg.ctrl.getSnap()
  }

  _validateRegisterThing (data) {
    super._validateRegisterThing(data)
    if (!data.opts) {
      throw new Error('ERR_THING_VALIDATE_OPTS_INVALID')
    }
  }

  async _connectThing (thg, model) {
    if (!thg.opts.containerId || !this.aedes) {
      return 0
    }

    const container = new Container({
      ...thg.opts,
      type: model,
      server: this.aedes,
      conf: this.conf.thing.container || {}
    })

    container.on('error', e => {
      this.debugThingError(thg, e)
    })

    thg.ctrl = container

    return 1
  }
}

module.exports = WrkContainerRack
