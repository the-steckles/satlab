// The words that name each row (its data-row key), shared by Learn, which boxes the rows a step names, and the hide-list test.
// A row is named when its name or short form stands alone, in any case. The receiver's state words name the Receiver row too.
export const ROW_NAMES = { rxState: 'Receiver|locked|marginal|lost|searching|frame sync|carrier lock|FEC lock|FEC failing', rxSource: 'Tracking|unknown signal|unexpected service|expected service',
  mer: 'MER', monMer: 'MER', esNeed: 'Needed to decode|needed', monLevel: 'Total output|level alarm|total level', monId: 'Service identity|identity|SATLAB-1 / CH 1|UNEXPECTED|waiting for FEC',
  monAuth: 'Content signature|signature|FAILED|verified', trueSource: 'Signal being tracked', esCarrier: 'Es/\\(N\\+I\\) carrier|two Es/\\(N\\+I\\) rows', esOverlay: 'Es/\\(N\\+I\\) overlay|two Es/\\(N\\+I\\) rows',
  monCarrier: 'Real carrier', monAlert: 'alert line|alarm line', blockNote: 'note under the chain|block’s note', chainTx: 'top row|Video encoder|Transport stream|BCH \\+ LDPC|Symbol mapper|PL framing|Pulse shaping|Upconvert|Satellite block',
  chainRx: 'bottom row|Dish \\+ LNB|Demodulator|FEC decoder|Demux|Video decoder', srcCarrier: 'Carrier video', srcOverlay: 'Overlay video', decoded: 'Decoded video|NO DECODED STREAM|BLOCKED',
  iq: 'IQ plot|Received IQ|dots|crosses|clouds', history: 'over time|dashed|dotted', cnDb: 'Link C/N|C/N', ratioDb: 'Overlay relative to carrier', modcod: 'MODCOD', authOn: 'Content authentication', pause: 'Pause',
  'key:ok': 'Working', 'key:warn': 'amber', 'key:bad': 'red', 'key:taken': 'pink', 'key:overlayUp': 'pink line' };
