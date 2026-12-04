import {Session} from 'node:inspector';
import {writeFileSync,readFileSync,readdirSync,mkdirSync} from 'node:fs';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import {AbstractService,AbstractRouter,ConfigProvider,OperationRegistry,ServiceDispatcher,RouterDispatcher,MessageFactory,OperationContract,OperationClient,CommunicationManager,DependencyToken,DependencyRegistry,FactoryDependencyProvider,JsonMessageCodec,parseJson} from '@adamantum/core';
import {InMemoryTransport,createInMemoryRuntime} from '@adamantum/in-memory';
import {createMinimalApp} from '@adamantum/example-minimal';
const json={parse:parseJson},env={parse:()=>({})};
function chain(count){
 const runtime=createInMemoryRuntime();
 const token=new DependencyToken('chain.client.v1',v=>v instanceof OperationClient,(client,access)=>new OperationClient(client.contract,input=>{access.assertAllowed('step');return client.request(input);}));
 const components=[{identity:'ingress',dependencies:['s0']},...Array.from({length:count},(_,i)=>({identity:`s${i}`,dependencies:i<count-1?[`client-${i}`]:[],outbound:i<count-1?[`s${i+1}`]:[]}))];
 const operations=Array.from({length:count},(_,i)=>({destination:`service://s${i}`,operation:'step',version:1,access:'public',signing:'none',delivery:'direct',persistence:'none',response:'inline',transport:'memory',binding:`s${i}`,allowedCallers:[i===0?'ingress':`s${i-1}`],dependencies:i<count-1?{next:{contract:token.id,provider:'factory',binding:`client-${i}`,allowedOperations:['step'],capabilities:{}}}:{}}));
 const manifest={version:'bench-v1',components,operations};const endpoints=new Map();
 for(let i=count-1;i>=0;i--){
  const config=new ConfigProvider(manifest),registry=new OperationRegistry(config);const last=i===count-1;
  const contract=new OperationContract(`service://s${i+1}`,'step',1,json,json);
  const manager=last?null:new CommunicationManager(`s${i}`,registry,new Map([['memory',new InMemoryTransport(new Map([[`s${i+1}`,endpoints.get(`s${i+1}`)]]))]]),runtime);
  class Service extends AbstractService {constructor(){super(config,`s${i}`,{},env);this.defineOperation({operation:'step',version:1,input:json,output:json,dependencies:last?{}:{next:token},handler:(input,_ctx,deps)=>last?input:deps.next.request(input)});}}
  const dependencies=last?new DependencyRegistry():new DependencyRegistry(new Map([[`client-${i}`,new FactoryDependencyProvider(token,ctx=>({value:manager.client(contract,ctx)}))]]));
  endpoints.set(`s${i}`,new ServiceDispatcher({service:new Service(),registry,dependencies,runtime}).endpoint(i===0?'ingress':`s${i-1}`));
 }
 const config=new ConfigProvider(manifest);class Router extends AbstractRouter {}
 const router=new RouterDispatcher({router:new Router(config,'ingress',{},env),registry:new OperationRegistry(config),transports:new Map([['memory',new InMemoryTransport(new Map([['s0',endpoints.get('s0')]]))]]),runtime});
 const endpoint=router.clientEndpoint({source:'client://bench/local'}),factory=new MessageFactory('client://bench/input',runtime),contract=new OperationContract('service://s0','step',1,json,json);
 return async data=>{const response=await endpoint.dispatch(factory.request(contract,data).toWire());if(response.header.type!=='RESPONSE')throw new Error('Benchmark failed');return response.payload.data;};
}
const source=createHash('sha256');
function hashDirectory(directory){for(const entry of readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){if(['dist','node_modules'].includes(entry.name))continue;const path=join(directory,entry.name);if(entry.isDirectory())hashDirectory(path);else if(/\.(ts|mjs|json)$/.test(path)){source.update(relative('.',path));source.update(readFileSync(path));}}}
hashDirectory('core');hashDirectory('adapters');source.update(readFileSync('package-lock.json'));source.update(readFileSync('benchmarks/baseline.mjs'));
const report={metadata:{timestamp:new Date().toISOString(),node:process.version,platform:os.platform(),release:os.release(),cpu:os.cpus()[0]?.model,cpus:os.availableParallelism(),parentCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),dirty:true,sourceSha256:source.digest('hex'),command:'node benchmarks/baseline.mjs',samplesPerRepeat:100,repeats:3,warmup:10,backgroundLoad:os.loadavg(),note:'Exploratory shared host; no production/network/true-database claims. Heap/RSS deltas are not total allocations; raw-domain is not feature-equivalent routing.'},rows:[]};
const runtime=createInMemoryRuntime(),factory=new MessageFactory('service://bench',runtime),contract=new OperationContract('service://echo','echo',1,json,json),codec=new JsonMessageCodec(runtime);
const chains=new Map([1,5,10].map(n=>[n,chain(n)]));const app=createMinimalApp();
for(const bytes of [128,1024,8192]){
 const payload={text:'x'.repeat(bytes)},model=factory.request(contract,payload),encoded=codec.encode(model);
 const cases=[['raw-domain',async x=>x],['validated-copy-domain',async x=>parseJson(parseJson(x))],['json-validate-copy',async x=>parseJson(x)],['codec-encode',async()=>codec.encode(model)],['codec-decode',async()=>codec.decode(encoded)],...[...chains].map(([n,call])=>[`in-memory-${n}-hops`,call])];
 if(bytes===128)cases.push(['fake-db-write',async()=>app.endpoint.dispatch(app.request('records.write',{id:'bench',value:payload.text}))]);
 for(const [name,call] of cases)for(const concurrency of [1,8])for(let repeat=0;repeat<3;repeat++){
  for(let n=0;n<10;n++)await call(payload);
  const latencies=[],cpu=process.cpuUsage(),memory=process.memoryUsage(),start=performance.now();
  let next=0;await Promise.all(Array.from({length:concurrency},async()=>{while(next++<100){const before=performance.now();await call(payload);latencies.push(performance.now()-before);}}));
  const durationMs=performance.now()-start,used=process.cpuUsage(cpu),after=process.memoryUsage();latencies.sort((a,b)=>a-b);
  const percentile=p=>latencies[Math.min(latencies.length-1,Math.floor(latencies.length*p))];
  report.rows.push({name,payloadTextBytes:bytes,concurrency,repeat,samples:latencies.length,durationMs,throughputPerSecond:latencies.length/durationMs*1000,p50Ms:percentile(.5),p95Ms:percentile(.95),p99Ms:percentile(.99),cpuUserMicros:used.user,cpuSystemMicros:used.system,heapDelta:after.heapUsed-memory.heapUsed,rssDelta:after.rss-memory.rss,referenceEnvelopeBytes:Buffer.byteLength(encoded)});
 }
}
const session=new Session();session.connect();
const post=(method,params={})=>new Promise((resolve,reject)=>session.post(method,params,(error,result)=>error?reject(error):resolve(result)));
report.allocationProfiles=[];
try {
 for(const [name,call] of [['json-validate-copy',async data=>parseJson(data)],['codec-encode',async()=>codec.encode(factory.request(contract,{text:'x'.repeat(1024)}))],...[...chains].map(([n,call])=>[`in-memory-${n}-hops`,call])]){
  await post('HeapProfiler.startSampling',{samplingInterval:4096,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
  for(let n=0;n<200;n++)await call({text:'x'.repeat(1024)});
  const {profile}=await post('HeapProfiler.stopSampling');
  const total=node=>node.selfSize+node.children.reduce((sum,child)=>sum+total(child),0);
  report.allocationProfiles.push({name,calls:200,payloadTextBytes:1024,samplingIntervalBytes:4096,estimatedAllocatedBytes:total(profile.head)});
 }
} finally {session.disconnect();}
mkdirSync('benchmarks/results',{recursive:true});
const output = `benchmarks/results/run-${report.metadata.timestamp.replace(/[-:.]/g,'')}-${report.metadata.sourceSha256.slice(0,12)}`;
writeFileSync(`${output}.json`,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
const columns=Object.keys(report.rows[0]);writeFileSync(`${output}.csv`,columns.join(',')+'\n'+report.rows.map(r=>columns.map(c=>r[c]).join(',')).join('\n')+'\n',{flag:'wx'});
console.log(`Saved ${report.rows.length} measured rows to ${output}.{json,csv}; source ${report.metadata.sourceSha256}.`);
