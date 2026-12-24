// The run being played right now.
let run=null;
function snap(){window.claude?.hot?.snapshot?.(()=>({run:run&&!run.done?run:null}))}

// other files can read run but only change it through this
const setRun = (v) => { run = v; };

export { run, setRun, snap };
