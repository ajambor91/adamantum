import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {URL} from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import {JsonMessageCodec,DEFAULT_LIMITS,FrameworkError} from '@adamantum/core';
const load=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url),'utf8'));
const schema=load('specification/protocol/v1/envelope.schema.json');
const validate=new Ajv2020({strict:true}).compile(schema);
test('language-neutral valid wire fixtures satisfy independent JSON Schema and exact UTF8 examples',()=>{
 const fixture=load('specification/conformance/v1/valid.json');const codec=new JsonMessageCodec({now:()=>fixture.now,nextId:()=> 'unused'});
 for(const c of fixture.cases){assert.equal(validate(c.value),true,JSON.stringify(validate.errors));const text=Buffer.from(c.utf8Hex,'hex').toString('utf8');assert.equal(text,JSON.stringify(c.value));assert.deepEqual(codec.decode(text).toWire(),c.value);assert.equal(codec.encode(codec.decode(text)),text);}
});
test('invalid fixtures separate structural schema rejection from runtime deadline and hop rules',()=>{
 const fixture=load('specification/conformance/v1/invalid.json');const codec=new JsonMessageCodec({now:()=>fixture.now,nextId:()=> 'unused'},DEFAULT_LIMITS);
 for(const c of fixture.cases){assert.equal(validate(c.value),c.schemaValid,c.name);assert.throws(()=>codec.decode(JSON.stringify(c.value)),error=>error instanceof FrameworkError && error.code===c.errorCode,c.name);}
});
