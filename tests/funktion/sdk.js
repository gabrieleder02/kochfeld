export default class {
  beta = { messages: { stream: o => ({ finalMessage: async () => { T.calls.push(o); if (T.boom) throw Object.assign(new Error('500 {"secret":"intern"}'), { status: T.boom }); return T.res; } }) } };
  models = { list: async () => { T.liste = (T.liste || 0) + 1; if (T.tot) throw Object.assign(new Error('invalid x-api-key'), { status: T.tot }); return {}; } };
}
