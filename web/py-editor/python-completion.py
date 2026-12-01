"""Static completions: inspect syntax and trusted standard-library objects, never execute project code."""
import ast as _complete_ast
import builtins as _complete_builtins
import importlib as _complete_importlib
import inspect as _complete_inspect
import re as _complete_re

def _orbit_complete(source, cursor):
    prefix=source[:cursor]
    match=_complete_re.search(r'(?:(\w+)\.)?(\w*)$',prefix)
    member,word=match.groups() if match else (None,'')
    line=prefix.count('\n')
    lines=source.splitlines()
    try: tree=_complete_ast.parse(source)
    except SyntaxError:
        if line<len(lines): lines[line]=''
        try: tree=_complete_ast.parse('\n'.join(lines))
        except SyntaxError: tree=_complete_ast.parse('')
    objects={k:getattr(_complete_builtins,k) for k in dir(_complete_builtins) if not k.startswith('_')}
    objects.update(Sprite=Sprite)
    functions={}
    modules={'math','random','statistics','json','csv','re','datetime','time','collections','itertools','functools','string'}
    literal_types={_complete_ast.List:list,_complete_ast.Dict:dict,_complete_ast.Set:set,_complete_ast.Tuple:tuple}
    for node in _complete_ast.walk(tree):
        if isinstance(node,(_complete_ast.FunctionDef,_complete_ast.AsyncFunctionDef)):
            args=[a.arg for a in node.args.posonlyargs+node.args.args]
            functions[node.name]={'name':node.name,'signature':'('+', '.join(args)+')','doc':(_complete_ast.get_docstring(node) or '')[:350]}
        elif isinstance(node,_complete_ast.Import):
            for alias in node.names:
                if alias.name in modules: objects[alias.asname or alias.name]=_complete_importlib.import_module(alias.name)
        elif isinstance(node,_complete_ast.ImportFrom) and node.module in modules and not node.level:
            module=_complete_importlib.import_module(node.module)
            for alias in node.names:
                if alias.name in vars(module): objects[alias.asname or alias.name]=vars(module)[alias.name]
        elif isinstance(node,_complete_ast.Assign):
            value=node.value;kind=literal_types.get(type(value))
            if isinstance(value,_complete_ast.Constant):kind=type(value.value)
            if isinstance(value,_complete_ast.Call) and isinstance(value.func,_complete_ast.Name):
                candidate=objects.get(value.func.id)
                if isinstance(candidate,type):kind=candidate
            for target in node.targets:
                if isinstance(target,_complete_ast.Name):
                    if kind:objects[target.id]=kind
                    elif target.id not in objects:functions[target.id]={'name':target.id,'signature':'','doc':'Project variable'}
    if member:
        obj=objects.get(member)
        if obj is None:return []
        values={}
        if isinstance(obj,type):
            for base in reversed(obj.__mro__):values.update(vars(base))
        elif isinstance(obj,type(_complete_ast)):values=vars(obj)
        else:return []
    else:values=objects
    result=[]
    for name,value in values.items():
        if not name.startswith(word) or name.startswith('_'):continue
        signature=''
        try:
            if callable(value):signature=str(_complete_inspect.signature(value))
        except (TypeError,ValueError):pass
        if signature.startswith('(self, '):signature='('+signature[7:]
        elif signature=='(self)':signature='()'
        doc=(_complete_inspect.getdoc(value) or '').split('\n\n')[0][:350]
        result.append({'name':name,'signature':signature[:180],'doc':doc})
    if not member:result.extend(v for k,v in functions.items() if k.startswith(word))
    return sorted({r['name']:r for r in result}.values(),key=lambda r:r['name'])[:60]
