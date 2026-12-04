import {NetworkConfigProvider,NetworkDefinition,NetworkRegistry,StaticComponentDiscovery} from '@adamantum/core';

// Metadata example only: no sockets, live providers or authorization are created.
const network = {
 id:'shop',version:'shop-config-1',trustDomains:[{id:'local'}],
 components:[
  {id:'checkout',address:'service://checkout',role:'service',trustDomain:'local',dependencies:[],resources:[],operations:[]},
  {id:'catalog',address:'service://catalog',role:'service',trustDomain:'local',dependencies:[],resources:['catalog-db'],operations:[{operation:'catalog.read',version:1}]},
 ],
 connections:[{id:'read-catalog',source:'checkout',target:'catalog',operation:'catalog.read',version:1,profile:'local-public-v1'}],
};
const deployment = {
 deployments:[{id:'local-process',platform:'process'}],
 instances:[
  {id:'checkout-1',component:'checkout',deployment:'local-process'},
  {id:'catalog-1',component:'catalog',deployment:'local-process'},
  {id:'catalog-2',component:'catalog',deployment:'local-process'},
 ],
 bindings:[{id:'catalog-local',transport:'memory',profile:'local-public-v1',endpointRef:'catalog-1-dispatcher',capabilities:{request:true,send:true,durable:false}}],
 routes:[{sourceInstance:'checkout-1',connection:'read-catalog',targetInstance:'catalog-1',binding:'catalog-local'}],
};
const provider = new NetworkConfigProvider(network,deployment);
const discovery = new StaticComponentDiscovery(new NetworkRegistry(new NetworkDefinition(network,deployment)));
console.log(JSON.stringify({catalogInstances:await discovery.discover('catalog'),checkout:provider.project('checkout-1')},null,2));
