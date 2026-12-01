"""Browser-supported IPython syntax; no operating-system shell execution."""
import shlex as _nb_shlex
import ast as _nb_ast

async def _nb_magic_line(name, line, scope):
    _nb_shell.user_ns=scope
    if name=='pip':
        args=_nb_shlex.split(line)
        if not args or args.pop(0)!='install' or not args or any(x.startswith('-') for x in args):
            raise ValueError('Use %pip install package_name [package_name...]. Browser-compatible packages only; pip flags are unsupported.')
        from js import orbitNotebookInstall
        await orbitNotebookInstall(_nb_json.dumps(args))
        print('Installed: '+', '.join(args))
        return
    if name=='matplotlib':
        if line.strip() not in ('','inline'): raise ValueError('Only %matplotlib inline is supported in the browser.')
        return
    if name=='run':
        args=_nb_shlex.split(line)
        if len(args)!=1 or not args[0].endswith('.py'):raise ValueError('Use %run filename.py for a project Python file.')
        import pathlib
        path=pathlib.Path(args[0]).resolve()
        if not path.is_relative_to('/studio'):raise ValueError('Run a file inside the project directory.')
        return await _studio_execute(path.read_text(),str(path),scope)
    if name=='timeit':
        # Bound the default calibration for classroom/browser use. Explicit flags remain available.
        if '-n' not in _nb_shlex.split(line):line='-n 100 '+line
        if '-r' not in _nb_shlex.split(line):line='-r 3 '+line
    if name not in ('time','timeit','who','whos','pwd','ls','cd','precision','pinfo','pinfo2'):
        raise ValueError('Unsupported browser magic %'+name+'. Supported: time, timeit, pip, run, who, whos, pwd, ls, cd, precision, matplotlib, pinfo.')
    return _nb_shell.run_line_magic(name,line)

async def _nb_magic_cell(name,line,body,scope):
    _nb_shell.user_ns=scope
    if name not in ('time','timeit','capture','writefile','html','latex'):
        raise ValueError('Unsupported browser cell magic %%'+name+'. Supported: time, timeit, capture, writefile, html, latex.')
    if name=='timeit':
        if '-n' not in _nb_shlex.split(line):line='-n 100 '+line
        if '-r' not in _nb_shlex.split(line):line='-r 3 '+line
    return _nb_shell.run_cell_magic(name,line,body)

def _nb_transform(code,scope):
    scope['_nb_magic_line']=lambda name,line:_nb_magic_line(name,line,scope)
    scope['_nb_magic_cell']=lambda name,line,body:_nb_magic_cell(name,line,body,scope)
    transformed=_nb_shell.input_transformer_manager.transform_cell(code)
    tree=_nb_ast.parse(transformed)
    class BrowserMagics(_nb_ast.NodeTransformer):
        def visit_Call(self,node):
            node=self.generic_visit(node)
            fn=node.func
            if isinstance(fn,_nb_ast.Attribute) and isinstance(fn.value,_nb_ast.Call) and isinstance(fn.value.func,_nb_ast.Name) and fn.value.func.id=='get_ipython':
                if fn.attr in ('system','getoutput','system_raw'):
                    raise ValueError('Shell commands (!) need an operating-system terminal and are unavailable in this browser notebook. Use Python or %pip install.')
                if fn.attr in ('run_line_magic','run_cell_magic'):
                    name='_nb_magic_line' if fn.attr=='run_line_magic' else '_nb_magic_cell'
                    return _nb_ast.copy_location(_nb_ast.Await(_nb_ast.Call(func=_nb_ast.Name(id=name,ctx=_nb_ast.Load()),args=node.args,keywords=node.keywords)),node)
            return node
    return _nb_ast.unparse(_nb_ast.fix_missing_locations(BrowserMagics().visit(tree)))
