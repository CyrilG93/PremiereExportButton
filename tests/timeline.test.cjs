// Run with node --test tests/timeline.test.cjs. No Adobe application is required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = vm.createContext({JSON: undefined});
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
    const jobs = context.planFiles(clips,'Demo: 4.0','.mov', name => name === 'Demo_ 4.0_001.mov');
    assert.equal(jobs[0].name, 'Demo_ 4.0_001_V2.mov');
    assert.equal(jobs[1].name, 'Demo_ 4.0_002.mov');
    assert.equal(context.fileStem('..'), 'Export');
    assert.equal(context.planFiles(clips,'','.mov',()=>false)[0].name,'HyperDeck_001.mov');
});

// Simulate a 29.97 fps sequence with an overlay across all three ranges.
function mockPremiere(failAt) {
    const timebase = 8475667200;
    const time = frame => ({ticks:String(frame*timebase)});
    const track = items => ({clips:Object.assign(items.map(c=>({
        name:c.name,start:time(c.start),end:time(c.end)
    })),{numItems:items.length})});
    const rendered = [], files = new Set(['preset']);
    let batches = 0;
    const copy = {
        sequenceID:'temp',timebase,
        setInPoint(s){this.start = Math.round(s*254016000000/timebase);},
        setOutPoint(s){this.end = Math.round(s*254016000000/timebase);},
        getInPointAsTime(){return time(this.start);},
        getOutPointAsTime(){return time(this.end);},
        exportAsMediaDirect(output,preset,mode){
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
            assert.equal(seq,copy);
            if(rendered.length===failAt) return '0';
            rendered.push([seq.start,seq.end,mode]);
            return String(rendered.length);
        },
        startBatch(){batches++;}
    }};
    const info = JSON.parse(context.ExportButton_timeline());
    assert.equal(info.name,source.name);
    const jobs = context.timelineRanges(info.tracks[0],1).map((range,i)=>({...range,output:i+'.mp4'}));
    return {rendered,run(direct,id='original'){
        const result = JSON.parse(context.ExportButton_renderRanges(id,jobs,'preset',direct,false));
        assert.equal(project.activeSequence,source);
        assert.equal(project.sequences.length,1);
        assert.equal(batches,direct || result.error ? 0 : 1);
        return result;
    }};
}
for (const direct of [true,false]) {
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
        getElementById:id=>id==='export-btn'?button:{addEventListener(){}},
        querySelectorAll:()=>[],addEventListener(){}
    };
    const panel = vm.createContext({document,window:{addEventListener(){}},require,
        CSInterface:function(){this.requestOpenExtension=id=>calls.push(id);}});
    vm.runInContext(fs.readFileSync('client/main.js','utf8'),panel);
    panel.handleExport=()=>calls.push('normal');
    panel.setupEventListeners();
    handlers.click({shiftKey:true});
    handlers.click({shiftKey:false});
    assert.deepEqual(calls,['com.cyrilg93.exportbutton.advanced','normal']);
});
