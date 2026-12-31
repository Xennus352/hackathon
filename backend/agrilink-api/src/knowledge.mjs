import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chunkText, assert, fail } from './policy.mjs';
export const MODEL='intfloat/multilingual-e5-small';
export const ONNX_MODEL='Xenova/multilingual-e5-small';
export const DIMENSIONS=384;
export const ASSET_HASHES={
  'onnx/model_quantized.onnx':'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193',
  'tokenizer.json':'0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39',
  'tokenizer_config.json':'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b'
};
let pipelinePromise;
async function embeddingRuntime(){
  // Appwrite's Alpine runtime uses musl. ONNX Runtime Web uses portable WASM,
  // avoiding the glibc-only native binding in onnxruntime-node.
  const [{Tokenizer},{InferenceSession,Tensor,env}]=await Promise.all([import('@huggingface/tokenizers'),import('onnxruntime-web')]);
  env.wasm.numThreads=1;
  await mkdir('/tmp/agrilink-models',{recursive:true});
  async function asset(name){
    const path=`/tmp/agrilink-models/${name.replaceAll('/','-')}`;
    try{const cached=await readFile(path);assert(createHash('sha256').update(cached).digest('hex')===ASSET_HASHES[name],'Cached embedding asset checksum mismatch',502);return cached;}catch(error){if(error.status)throw error;}
    const response=await fetch(`https://huggingface.co/${ONNX_MODEL}/resolve/main/${name}`);
    assert(response.ok,`Embedding asset download failed: ${name}`,502);
    const bytes=Buffer.from(await response.arrayBuffer());assert(createHash('sha256').update(bytes).digest('hex')===ASSET_HASHES[name],'Downloaded embedding asset checksum mismatch',502);await writeFile(path,bytes);return bytes;
  }
  const [vocabulary,config,model]=await Promise.all([asset('tokenizer.json'),asset('tokenizer_config.json'),asset('onnx/model_quantized.onnx')]);
  const tokenizer=new Tokenizer(JSON.parse(vocabulary),JSON.parse(config));
  const session=await InferenceSession.create(model,{executionProviders:['wasm'],graphOptimizationLevel:'all',enableMemPattern:false});
  return {tokenizer,session,Tensor};
}
export async function embed(texts,prefix='passage: '){
  pipelinePromise??=embeddingRuntime().catch(error=>{pipelinePromise=undefined;throw error;});
  const {tokenizer,session,Tensor}=await pipelinePromise;
  const vectors=[];
  for(const text of texts){
    const encoded=tokenizer.encode(`${prefix}${text}`,{add_special_tokens:true,return_token_type_ids:true});
    assert(encoded.ids.length<=512,'Chunk exceeds the model token limit. Shorten this passage.',422);
    const shape=[1,encoded.ids.length];const inputs={input_ids:new Tensor('int64',BigInt64Array.from(encoded.ids,BigInt),shape),attention_mask:new Tensor('int64',BigInt64Array.from(encoded.attention_mask,BigInt),shape)};
    if(session.inputNames.includes('token_type_ids'))inputs.token_type_ids=new Tensor('int64',BigInt64Array.from(encoded.token_type_ids,BigInt),shape);
    const output=await session.run(inputs);const states=output.last_hidden_state||Object.values(output)[0];
    const vector=Array(DIMENSIONS).fill(0);let tokens=0;
    for(let index=0;index<encoded.ids.length;index++){if(!encoded.attention_mask[index])continue;tokens++;for(let d=0;d<DIMENSIONS;d++)vector[d]+=states.data[index*DIMENSIONS+d];}
    for(let d=0;d<DIMENSIONS;d++)vector[d]/=tokens;
    const norm=Math.hypot(...vector);for(let d=0;d<DIMENSIONS;d++)vector[d]/=norm;
    assert(vector.length===DIMENSIONS&&vector.every(Number.isFinite),'Embedding model output is invalid',502);vectors.push(vector);
  }
  return vectors;
}
const XML_ENTITIES={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
function decodeXml(value){
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi,(match,entity)=>{
    const lower=entity.toLowerCase();
    if(lower.startsWith('#x'))return String.fromCodePoint(parseInt(lower.slice(2),16));
    if(lower.startsWith('#'))return String.fromCodePoint(parseInt(lower.slice(1),10));
    return XML_ENTITIES[lower]??match;
  });
}
function columnIndex(ref){
  let index=0;
  for(const char of ref.toUpperCase())index=index*26+(char.charCodeAt(0)-64);
  return index-1;
}
async function extractXlsx(bytes){
  const JSZip=(await import('jszip')).default;
  let zip;
  try{zip=await JSZip.loadAsync(bytes);}catch{fail('Invalid Excel (.xlsx) file.',415);}
  const sharedFile=zip.file('xl/sharedStrings.xml');
  const shared=[];
  if(sharedFile){
    const xml=await sharedFile.async('string');
    for(const match of xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/gi)){
      const texts=[...match[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)].map(part=>decodeXml(part[1]));
      shared.push(texts.join(''));
    }
  }
  const sheetNames=Object.keys(zip.files)
    .filter(name=>/^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort((a,b)=>Number(a.match(/sheet(\d+)\.xml$/i)[1])-Number(b.match(/sheet(\d+)\.xml$/i)[1]));
  assert(sheetNames.length,'Excel workbook has no worksheets.',422);
  const lines=[];
  for(const sheetName of sheetNames){
    const xml=await zip.file(sheetName).async('string');
    for(const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/gi)){
      const values=[];
      for(const cell of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/gi)){
        const attrs=cell[1]||'';
        const inner=cell[2]||'';
        const ref=attrs.match(/\br="([A-Z]+)\d+"/i)?.[1];
        const index=ref?columnIndex(ref):values.length;
        let value='';
        if(/\bt="s"/i.test(attrs)){
          const raw=inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i)?.[1]??'';
          value=shared[Number(decodeXml(raw).trim())]??'';
        }else if(/\bt="inlineStr"/i.test(attrs)){
          value=[...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/gi)].map(part=>decodeXml(part[1])).join('');
        }else{
          const raw=inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i)?.[1]??'';
          value=raw?decodeXml(raw):'';
        }
        value=value.replace(/\r?\n/g,' ').replace(/\s+/g,' ').trim();
        if(value)values[index]=value;
      }
      const line=values.filter(Boolean).join(' | ').trim();
      if(line)lines.push(line);
    }
  }
  return lines.join('\n');
}
export async function extract(bytes,filename){
  const ext=filename.split('.').pop()?.toLowerCase();
  if(ext==='xlsx')return extractXlsx(bytes);
  if(ext==='docx'){const mammoth=await import('mammoth');return (await mammoth.extractRawText({buffer:bytes})).value;}
  if(ext==='csv'){const {parse}=await import('csv-parse/sync');return parse(bytes.toString('utf8'),{bom:true,skip_empty_lines:true}).map(row=>row.join(' | ')).join('\n');}
  if(ext==='json')return JSON.stringify(JSON.parse(bytes.toString('utf8')),null,2);
  if(ext==='txt')return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  fail('Supported knowledge formats: XLSX, DOCX, TXT, CSV, JSON.');
}
export async function processKnowledge({document,readFile,saveChunk,update,runId}){
  assert(['draft','failed','rejected','review'].includes(document.status),'Archive published knowledge before creating a new revision.');
  await update({status:'processing',processingRunId:runId,processingLog:'Extracting document text…'});
  try{
    const content=document.fileId?await readFile(document.fileId):document.content;
    assert(typeof content==='string'&&content.trim().length>20,'No usable text was extracted. Add content rows to the Excel file and upload again.',422);
    assert(content.length<=100000,'Extracted text exceeds 100,000 characters; split the source document.',422);
    const chunks=chunkText(content);
    assert(chunks.length<=180,'Document contains too many chunks; split it into smaller documents.',422);
    await update({content,processingLog:`Extracted ${content.length} characters; generating ${chunks.length} multilingual embeddings.`});
    for(let index=0;index<chunks.length;index++){
      const [embedding]=await embed([chunks[index]]);
      await saveChunk({documentId:document.$id,documentVersion:document.version,runId,position:index,text:chunks[index],embedding,embeddingModel:MODEL,embeddingDimensions:DIMENSIONS,language:document.language,cropType:document.cropType??'',category:document.category,source:document.source,status:'review'});
      await update({processingLog:`Embedded ${index+1}/${chunks.length} chunks.`});
    }
    return await update({status:'review',chunkCount:chunks.length,embeddingModel:MODEL,embeddingDimensions:DIMENSIONS,contentHash:createHash('sha256').update(content).digest('hex'),processingLog:`Extraction, cleaning, chunking and ${chunks.length} embeddings completed. Awaiting department approval.`});
  }catch(error){await update({status:'failed',processingLog:String(error.message).slice(0,9000)});throw error;}
}
