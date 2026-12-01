"""Jedi static analysis plus live types, with no evaluation of user properties."""
import inspect as _nc_inspect
import types as _nc_types
import re as _nc_re
import jedi as _nc_jedi

def _orbit_notebook_complete(source,cursor,context=''):
    prefix=source[:cursor];source=context+'\n'+source;position=len(context)+1+cursor
    before=source[:position];line=before.count('\n')+1;column=len(before.rsplit('\n',1)[-1]);results={}
    try:
        for item in _nc_jedi.Script(source,path='/studio/notebook_completion.py').complete(line,column)[:80]:
            signatures=item.get_signatures();signature=signatures[0].to_string() if signatures else ''
            results[item.name]={'name':item.name,'signature':signature[len(item.name):] if signature.startswith(item.name) else signature,'doc':item.docstring(raw=True)[:500]}
    except Exception:pass
    match=_nc_re.search(r'(?:(\w+)\.)?(\w*)$',prefix)
    member,word=match.groups() if match else (None,'')
    scope=globals().get('_studio_scope',{})
    if member and member in scope:
        obj=scope[member];values={}
        if isinstance(obj,_nc_types.ModuleType):values=vars(obj)
        else:
            cls=obj if isinstance(obj,type) else type(obj)
            for base in reversed(cls.__mro__):values.update(vars(base))
            try:values.update(object.__getattribute__(obj,'__dict__'))
            except (AttributeError,TypeError):pass
    elif not member:values=scope
    else:values={}
    for name,value in values.items():
        if not isinstance(name,str) or name.startswith('_') or not name.startswith(word):continue
        signature='';doc='Runtime '+type(value).__name__
        if isinstance(value,(_nc_types.FunctionType,_nc_types.BuiltinFunctionType,_nc_types.MethodDescriptorType)):
            try:signature=str(_nc_inspect.signature(value));doc=(_nc_inspect.getdoc(value) or doc)[:500]
            except (ValueError,TypeError):pass
        if isinstance(value,property):doc='Property (not evaluated for completion)'
        results[name]={'name':name,'signature':signature,'doc':doc}
    return sorted(results.values(),key=lambda x:x['name'])[:80]
