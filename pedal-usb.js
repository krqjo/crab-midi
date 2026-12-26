// Conexão no Android: o Chrome de lá abre a lista do Web Serial, mas em muitos aparelhos ela não mostra
// portas USB. Aqui a mesma conversa vai por WebUSB. O objeto devolvido imita uma SerialPort, só com o que
// pedal-editor.html usa. Serve para placas com USB serial padrão (CDC-ACM), como a porta nativa do ESP32-S3 e o CH343.
const PortaUsb = (() => {
  // Com "Site para computador" ligado, o Chrome do Android diz que é Linux: aí o que o denuncia é a tela de toque.
  const sistema = navigator.userAgentData ? navigator.userAgentData.platform : navigator.userAgent;
  const android = /Android/.test(sistema) || (/Linux/.test(sistema) && navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);
  const NA_FILA = 8;  // leituras pedidas de uma vez, para não perder dados entre uma e outra
  class Porta {
    constructor(d) { this.d = d; }
    async open({ baudRate }) {
      const d = this.d;
      await d.open();
      try {
        if (!d.configuration) await d.selectConfiguration(1);
        const acha = classe => d.configuration.interfaces.find(i => i.alternates[0].interfaceClass === classe);
        const controle = acha(2), dados = acha(10);
        const ponto = direcao => dados && dados.alternates[0].endpoints.find(e => e.type === 'bulk' && e.direction === direcao);
        this.entra = ponto('in'); this.sai = ponto('out');
        if (!controle || !this.entra || !this.sai) throw new Error('CDC?');
        this.controle = controle.interfaceNumber;
        await d.claimInterface(this.controle);
        await d.claimInterface(dados.interfaceNumber);
        // velocidade, 1 bit de parada, sem paridade, 8 bits
        const v = new DataView(new ArrayBuffer(7));
        v.setUint32(0, baudRate, true); v.setUint8(6, 8);
        await this.pedir(0x20, 0, v.buffer);
      } catch (e) { await d.close().catch(() => {}); throw e; }
      this.readable = this.leitura();
      this.writable = new WritableStream({ write: async b => {
        const r = await d.transferOut(this.sai.endpointNumber, b);
        if (r.status !== 'ok') throw new Error(r.status);
      } });
    }
    pedir(request, value, dados) {
      return this.d.controlTransferOut({ requestType: 'class', recipient: 'interface', request, value, index: this.controle }, ...(dados ? [dados] : []));
    }
    leitura() {
      const { d, entra } = this, fila = [];
      let fim = false;
      // do tamanho de um pacote: um pedido maior ficaria esperando mais dados quando a mensagem acaba num pacote cheio
      const mais = () => { const p = d.transferIn(entra.endpointNumber, entra.packetSize); p.catch(() => {}); fila.push(p); };
      return new ReadableStream({
        start() { for (let i = 0; i < NA_FILA; i++) mais(); },
        async pull(c) {
          for (;;) {
            const r = await fila.shift();
            if (fim) return;
            if (r.status === 'stall') await d.clearHalt('in', entra.endpointNumber);
            mais();
            if (r.data && r.data.byteLength) return c.enqueue(new Uint8Array(r.data.buffer, r.data.byteOffset, r.data.byteLength));
          }
        },
        cancel() { fim = true; },
      });
    }
    setSignals({ dataTerminalReady, requestToSend }) { return this.pedir(0x22, (dataTerminalReady ? 1 : 0) | (requestToSend ? 2 : 0)); }
    close() { return this.d.close(); }
  }
  return {
    usar: android && !!navigator.usb,
    // sem filtro: se a lista vier vazia, é porque o Android não enxerga a placa
    escolher: async () => new Porta(await navigator.usb.requestDevice({ filters: [] })),
  };
})();
