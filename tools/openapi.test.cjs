require("../ui/locales/vi.js");require("../ui/locales/en.js");require("../ui/core/i18n.js");
const {test}=require("node:test");
const assert=require("node:assert/strict");
global.window={};
require("../ui/openapi.js");
const {operations,draft,hints}=window.openApiTools;

test("Swagger 2.0 resolves definitions and parameter overrides",()=>{
  const doc={swagger:"2.0",basePath:"/v2/",definitions:{Order:{properties:{
    id:{type:"integer",readOnly:true},name:{type:"string",example:"demo"}
  }}},paths:{"/orders/{id}":{
    parameters:[{name:"id",in:"path",required:true},{name:"tenant",in:"query",default:"old"}],
    put:{parameters:[
      {name:"tenant",in:"query",default:"selected"},
      {name:"payload",in:"body",schema:{$ref:"#/definitions/Order"}}
    ]}
  }}};
  const [op]=operations(doc), value=draft(doc,op);
  assert.equal(op.method,"PUT");
  assert.equal(value.prefix,"/v2");
  assert.equal(value.params[1].value,"selected");
  assert.deepEqual(JSON.parse(value.body),{name:"demo"});
});

test("OpenAPI 3 keeps only the server path and resolves local references",()=>{
  const doc={openapi:"3.1.0",servers:[{url:"https://other.invalid/v3"}],
    components:{schemas:{"Page/Item":{type:"array",items:{enum:["one","two"]}}}},
    paths:{"/new":{post:{requestBody:{content:{"application/json":{
      schema:{$ref:"#/components/schemas/Page~1Item"}
    }}}}}}};
  const d=draft(doc,operations(doc)[0]);
  assert.equal(d.prefix,"/v3");
  assert.deepEqual(JSON.parse(d.body),["one"]);
  assert.equal(d.headers,"Content-Type: application/json");
});

test("Recursive schemas stop and remote references are not fetched",()=>{
  const doc={components:{schemas:{Node:{properties:{
    child:{$ref:"#/components/schemas/Node"},other:{$ref:"https://other.invalid/item"}
  }}}},paths:{"/node":{post:{requestBody:{content:{"application/json":{
    schema:{$ref:"#/components/schemas/Node"}
  }}}}}}};
  const value=draft(doc,operations(doc)[0]);
  assert.ok(value.body.length<1000);
  assert.equal(JSON.parse(value.body).other,"");
});

test("Project-specific schema paths take precedence over framework hints",()=>{
  assert.equal(hints({stack:"fastapi"})[0],"/openapi.json");
  assert.equal(hints({stack:"spring"})[0],"/v3/api-docs");
  assert.equal(hints({stack:"dotnet"},{routes:["/swagger"],specPaths:["/docs/v2/api.json"]})[0],"/docs/v2/api.json");
  assert.equal(hints({stack:"nest",routes:["/docs"]})[0],"/docs-json");
});
