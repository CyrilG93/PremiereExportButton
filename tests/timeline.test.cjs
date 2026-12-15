// Run with node --test tests/timeline.test.cjs. No Adobe application is required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = vm.createContext({JSON: undefined, require, CSInterface: function(){},
    $:{os:'Macintosh'},
    document:{getElementById:()=>null}});
vm.runInContext(fs.readFileSync('client/main.js','utf8'),context);
for (const file of ['client/ranges.js', 'host/host.jsx']) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), context);
}
const clips = [[0,113],[168,246],[246,331],[386,523]].map(([start,end]) => ({start,end,name:'HyperDeck'}));
const ranges = gap => Array.from(context.timelineRanges(clips, gap), r => [r.start,r.end]);
test('touching cuts, exact gap threshold and empty tracks', () => {
    assert.deepEqual(ranges(0), [[0,113],[168,246],[246,331],[386,523]]);
    assert.deepEqual(ranges(1), [[0,113],[168,331],[386,523]]);
    assert.deepEqual(ranges(55), ranges(1));
    assert.deepEqual(ranges(56), [[0,523]]);
    assert.equal(context.timelineRanges([],1).length, 0);
    assert.equal(context.timelineRanges([{start:0,end:1},{start:2,end:3}],1).length,2);
});
test('portable file names, dots and existing exports', () => {
    const jobs = context.planFiles(clips,'{SEQ}_{NNN}','Demo: 4.0','.mov', name => name === 'Demo_ 4.0_001.mov');
    assert.equal(jobs[0].name, 'Demo_ 4.0_001_V2.mov');
    assert.equal(jobs[1].name, 'Demo_ 4.0_002.mov');
    assert.equal(context.fileStem('..'), 'Export');
    assert.equal(context.planFiles(clips,'{CLIP}_{NNN}','','.mov',()=>false)[0].name,'HyperDeck_001.mov');
});

test('patterns support literal text, padding, dates and repeated names',()=>{
    const names = pattern => Array.from(context.planFiles(clips,pattern,'Test','.mp4',()=>false),job=>job.name);
    assert.deepEqual(names('{SEQ}_Video_{V}'),[1,2,3,4].map(n=>'Test_Video_'+n+'.mp4'));
    assert.equal(names('{CLIP}_{VV}')[1],'HyperDeck_02.mp4');
    assert.equal(names('{CLIP}')[1],'HyperDeck_V2.mp4');
    assert.equal(context.parseSuffixPattern('{SEQ}_{DATE}_{TIME}_{VV}',101,'$&',null,new Date(2026,1,3,4,5)),
        '$&_2026-02-03_04-05_101');
    assert.equal(context.savedPattern({naming:'clip'}),'{CLIP}_{NNN}');
    assert.equal(context.savedPattern({naming:'custom',custom:'Cut'}),'Cut_{NNN}');
    assert.equal(context.savedPattern({}),'{SEQ}_{NNN}');
});

// Export the same two ranges twice, then update one independently.
test('clip numbering stays stable across independent revisions',()=>{
    const files = new Set();
    const batch = (pattern='{SEQ}_Video_{N}_V{V}') => Array.from(
        context.planFiles(clips.slice(0,2),pattern,'Test','.mp4',name=>files.has(name)),job=>job.name);
    const first = batch();
    assert.deepEqual(first,['Test_Video_1_V1.mp4','Test_Video_2_V1.mp4']);
    first.forEach(name=>files.add(name));
    assert.deepEqual(batch(),['Test_Video_1_V2.mp4','Test_Video_2_V2.mp4']);
    files.add('Test_Video_1_V2.mp4');
    assert.deepEqual(batch(),['Test_Video_1_V3.mp4','Test_Video_2_V2.mp4']);
    files.add('001_v01.mp4');
    assert.deepEqual(batch('{nnn}_v{vv}'),['001_v02.mp4','002_v01.mp4']);
    assert.equal(context.savedPattern({pattern:'{SEQ}_V{VV}'}),'{SEQ}_V{NN}');
    assert.equal(context.savedPattern({pattern:'{N}_V{V}',separateVersions:true}),'{N}_V{V}');
    assert.equal(context.parseSuffixPattern('{N}_V{V}',3,'Test'),'{N}_V3');
});

// Simulate a 29.97 fps sequence with an overlay across all three ranges.
function mockPremiere(failAt, windows = false) {
    context.$.os = windows ? 'Windows 11' : 'Macintosh';
    const presetPath = windows ? 'C:\\Presets\\video.epr' : 'preset';
    const timebase = 8475667200;
    const time = frame => ({ticks:String(frame*timebase)});
    const track = items => ({clips:Object.assign(items.map(c=>({
        name:c.name,start:time(c.start),end:time(c.end)
    })),{numItems:items.length})});
    const rendered = [], files = new Set([presetPath]);
    let batches = 0;
    const copy = {
        sequenceID:'temp',timebase,
        setInPoint(s){this.start = Math.round(s*254016000000/timebase);},
        setOutPoint(s){this.end = Math.round(s*254016000000/timebase);},
        getInPointAsTime(){return time(this.start);},
        getOutPointAsTime(){return time(this.end);},
        exportAsMediaDirect(output,preset,mode){
            assert.equal(preset, presetPath);
            if (windows) assert.match(output, /^C:\\Exports\\/);
            rendered.push([this.start,this.end,mode]);
            files.add(output);
        }
    };
    const source = {
        sequenceID:'original',name:'A "test"\n',timebase,
        videoTracks:Object.assign([track(clips),track([{start:0,end:523,name:'Logo'}])], {numTracks:2}),
        clone(){project.sequences.push(copy);project.activeSequence=copy;return true;}
    };
    const project = {
        activeSequence:source, sequences:[source],
        deleteSequence(seq){assert.equal(seq,copy);this.sequences.pop();return true;},
        openSequence(id){assert.equal(id,source.sequenceID);this.activeSequence=source;}
    };
    Object.defineProperty(project.sequences,'numSequences',{get(){return this.length;}});
    context.File = function(name){this.exists=files.has(name);this.length=10;};
    context.app = {project,encoder:{
        launchEncoder(){},
        encodeSequence(seq,output,preset,mode){
            assert.equal(preset, presetPath);
            if (windows) assert.match(output, /^C:\\Exports\\/);
            assert.equal(seq,copy);
            // Simulate the opaque exception raised by native Adobe APIs.
            if (failAt === 'native') throw Error('Unknown error exception');
            if(rendered.length===failAt) return '0';
            rendered.push([seq.start,seq.end,mode]);
            return String(rendered.length);
        },
        startBatch(){batches++;}
    }};
    const info = JSON.parse(context.ExportButton_timeline());
    assert.equal(info.name,source.name);
    const jobs = context.timelineRanges(info.tracks[0],1).map((range,i)=>({...range,
        output:(windows ? 'C:/Exports/' : '')+i+'.mp4'}));
    return {rendered,run(direct,id='original'){
        const result = JSON.parse(context.ExportButton_renderRanges(id,jobs,
            windows ? 'C:/Presets/video.epr' : presetPath,direct,false));
        assert.equal(project.activeSequence,source);
        assert.equal(project.sequences.length,1);
        assert.equal(batches,direct || result.error ? 0 : 1);
        return result;
    }};
}
for (const direct of [true,false]) {
    test((direct?'Direct':'AME')+' normalizes Windows preset and output paths',()=>{
        assert.deepEqual(mockPremiere(undefined,true).run(direct),{done:3});
    });
    test((direct?'Direct':'AME')+' renders the full sequence over reference ranges only',()=>{
        const mock=mockPremiere();
        assert.deepEqual(mock.run(direct),{done:3});
        assert.deepEqual(mock.rendered,[[0,113,1],[168,331,1],[386,523,1]]);
    });
}
test('queue failure cleans up the copy and reports partial progress',()=>{
    const result=mockPremiere(1).run(false);
    assert.equal(result.done,1);
    assert.match(result.error,/rejected/);
});
test('native queue exceptions identify the failing operation and file',()=>{
    const result=mockPremiere('native').run(false);
    assert.equal(result.done,0);
    assert.match(result.error,/Queue file 1: 0.mp4: Error: Unknown error exception/);
});
test('stale preview cannot export a different active sequence',()=>{
    assert.match(mockPremiere().run(false,'other').error,/changed/);
});

test('Shift opens the dialog without starting a normal export',()=>{
    const handlers = {}, calls = [];
    const button = {
        classList:{remove(){},toggle(){}},
        addEventListener(name,fn){handlers[name]=fn;}
    };
    const document = {
        getElementById:id=>id==='export-btn'?button:id==='debug-log'?null:{addEventListener(){}},
        querySelectorAll:()=>[],addEventListener(){}
    };
    const timers = new Map();
    function tick() {
        for (const [id, fn] of [...timers]) {
            timers.delete(id);
            fn();
        }
    }
    const panel = vm.createContext({document,window:{addEventListener(){}},require,
        setTimeout(fn){timers.set(fn,fn);return fn;},clearTimeout(fn){timers.delete(fn);},
        CSInterface:function(){
            this.requestOpenExtension=id=>calls.push(id);
            this.addEventListener=(name,fn)=>{handlers[name.split('.').pop()]=fn;};
        }});
    vm.runInContext(fs.readFileSync('client/main.js','utf8'),panel);
    panel.handleExport=()=>calls.push('normal');
    panel.setupEventListeners();
    handlers.click({shiftKey:true});
    tick();
    handlers.visible();
    tick();
    handlers.click({shiftKey:false});
    const id='com.cyrilg93.exportbutton.advanced';
    assert.deepEqual(calls,[id,'normal']);
    // A missed first request retries only once, even if Shift was lost during focus transfer.
    handlers.mousedown({button:0,shiftKey:true});
    handlers.click({shiftKey:false,detail:1});
    tick();tick();tick();
    assert.deepEqual(calls,[id,'normal',id,id]);

    // Focus transfer can leave CEP with only the press or only the release.
    calls.length=0;
    handlers.mousedown({button:0,shiftKey:true});
    tick();
    handlers.visible();
    tick();
    assert.deepEqual(calls,[id]);
    // A late click from that press must never trigger a normal export.
    handlers.click({detail:1,shiftKey:false});
    handlers.mousedown({button:0,shiftKey:false});
    handlers.mouseup({button:0,shiftKey:false});
    handlers.click({detail:1,shiftKey:false});
    assert.deepEqual(calls,[id,'normal']);
    handlers.mouseup({button:0,shiftKey:true});
    tick();
    handlers.visible();
    tick();
    assert.deepEqual(calls,[id,'normal',id]);
    // A complete gesture opens once, even if Shift is released before click.
    handlers.mousedown({button:0,shiftKey:true});
    handlers.mouseup({button:0,shiftKey:false});
    handlers.click({detail:1,shiftKey:false});
    tick();
    handlers.visible();
    tick();
    assert.deepEqual(calls,[id,'normal',id,id]);
    // An event queued by the previous dialog must not cancel the next launch.
    calls.length=0;
    handlers.mousedown({button:0,shiftKey:true});
    handlers.visible();
    tick();
    assert.deepEqual(calls,[id]);
    handlers.closed();
    tick();
    assert.deepEqual(calls,[id]);
});

test('Advanced confirms display only after a visible, focused frame',()=>{
    const events=[], handlers={}, frames=[];
    let visible='false', focused=true;
    const dialog=vm.createContext({
        window:{addEventListener(name,fn){handlers[name]=fn;}},
        document:{getElementById:()=>({}),querySelector:()=>({}),hasFocus:()=>focused},
        requestAnimationFrame:fn=>frames.push(fn),
        CSEvent:function(type){this.type=type;},
        ADVANCED_ID:'advanced',ADVANCED_VISIBLE:'visible',ADVANCED_CLOSED:'closed',
        csInterface:{evalScript(){},isWindowVisible:()=>visible,dispatchEvent:e=>events.push(e.type)},
        applyPremierePanelTheme(){}, Persistence:{init(){}}
    });
    vm.runInContext(fs.readFileSync('client/advanced.js','utf8'),dialog);
    const paint=()=>frames.splice(0).forEach(fn=>fn());
    paint();
    assert.deepEqual(events,[]);
    visible='true';
    focused=false;
    handlers.focus();
    paint();
    assert.deepEqual(events,[]);
    focused=true;
    handlers.focus();
    paint();
    assert.deepEqual(events,['visible']);
    handlers.pagehide();
    assert.deepEqual(events,['visible','closed']);
});
