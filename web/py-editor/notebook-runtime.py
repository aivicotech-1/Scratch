"""Rich display using IPython's real display formatter and publisher."""
import json as _nb_json
import base64 as _nb_base64
import traceback as _nb_traceback
import io as _nb_io
import html as _nb_html
from IPython.core.interactiveshell import InteractiveShell as _NotebookShell
from IPython.display import display as _nb_display

_nb_shell = _NotebookShell.instance()

def _nb_send(output):
    from js import studioNotebookOutput
    text = _nb_json.dumps(output, ensure_ascii=False)
    if len(text)>8000000: raise ValueError('This notebook output exceeds 8 MB.')
    studioNotebookOutput(text)

def _nb_publish(data, metadata=None, source=None, transient=None, update=False, **kwargs):
    _nb_send({'output_type':'update_display_data' if update else 'display_data',
              'data':data,'metadata':metadata or {},'transient':transient or {}})

def _nb_clear(wait=False):
    _nb_send({'output_type':'clear_output','wait':bool(wait)})

_nb_shell.display_pub.publish = _nb_publish
_nb_shell.display_pub.clear_output = _nb_clear

def _nb_format(value):
    if type(value).__module__.startswith('plotly') and hasattr(value,'to_json'):
        return {'application/vnd.plotly.v1+json':_nb_json.loads(value.to_json()),'text/plain':'Interactive Plotly figure'},{}
    if type(value).__module__.startswith('matplotlib') and hasattr(value,'savefig'):
        stream=_nb_io.BytesIO();value.savefig(stream,format='png',bbox_inches='tight')
        return {'image/png':_nb_base64.b64encode(stream.getvalue()).decode('ascii')},{}
    return _nb_shell.display_formatter.format(value)

async def _orbit_notebook_execute(code,filename,scope):
    scope['display']=_nb_display
    scope['get_ipython']=lambda: _nb_shell
    previous_show = None
    import importlib.util as _nb_util
    if _nb_util.find_spec('matplotlib'):
        import matplotlib as _nb_mpl
        _nb_mpl.use('Agg')
        import matplotlib.pyplot as _nb_plt
        from matplotlib.figure import Figure as _nb_Figure
        _nb_shell.display_formatter.formatters['image/png'].for_type(
            _nb_Figure, lambda figure: _nb_base64.b64decode(_nb_format(figure)[0]['image/png']))
        previous_show = _nb_plt.show
        def notebook_show(*args, **kwargs):
            for number in _nb_plt.get_fignums():
                data,metadata=_nb_format(_nb_plt.figure(number))
                _nb_publish(data,metadata)
            _nb_plt.close('all')
        _nb_plt.show=notebook_show
    try:
        code_to_run=_nb_transform(code,scope)
        value=await _studio_execute(code_to_run,filename,scope,capture_last=True)
        if value is not None and not code.rstrip().endswith(';'):
            data,metadata=_nb_format(value)
            _nb_send({'output_type':'execute_result','data':data,'metadata':metadata,'execution_count':None})
    except Exception as error:
        _nb_send({'output_type':'error','ename':type(error).__name__,'evalue':str(error),
                  'traceback':_nb_traceback.format_exception(type(error),error,error.__traceback__)})
        raise
    finally:
        if previous_show is not None:
            _nb_plt.show=previous_show

def _nb_table(rows, columns=None):
    if hasattr(rows,'to_dict') and hasattr(rows,'columns'):
        _nb_display(rows);return
    rows=list(rows)
    if rows and isinstance(rows[0],dict):
        columns=list(columns or dict.fromkeys(key for row in rows for key in row))
        rows=[[row.get(key,'') for key in columns] for row in rows]
    else:
        rows=[list(row) for row in rows]
        columns=list(columns or range(len(rows[0]) if rows else 0))
    if len(rows)>1000 or len(columns)>100: raise ValueError('Tables support up to 1,000 rows and 100 columns.')
    esc=lambda x:_nb_html.escape(str(x))
    html='<table><thead><tr>'+''.join('<th>'+esc(c)+'</th>' for c in columns)+'</tr></thead><tbody>'
    html+=''.join('<tr>'+''.join('<td>'+esc(v)+'</td>' for v in row)+'</tr>' for row in rows)+'</tbody></table>'
    _nb_publish({'text/html':html,'text/plain':str(rows)})

def _nb_chart(x,y,kind='line',title='',name='Series'):
    if kind not in ('line','scatter','bar'): raise ValueError('Use line, scatter or bar.')
    x,y=list(x),list(y)
    if len(x)!=len(y) or len(x)>10000: raise ValueError('Use equal-length arrays with at most 10,000 points.')
    trace={'x':x,'y':y,'name':str(name),'type':'bar' if kind=='bar' else 'scatter','mode':'markers' if kind=='scatter' else 'lines+markers'}
    _nb_publish({'application/vnd.plotly.v1+json':{'data':[trace],'layout':{'title':str(title)}},'text/plain':str(title) or 'Chart'})

_studio_module('orbit_notebook',{'table':_nb_table,'chart':_nb_chart,'display':_nb_display})

# Figure dictionaries work without installing the Python Plotly package.
def _nb_plot(data, layout=None):
    if not isinstance(data,(list,tuple)):raise ValueError('plot expects a list of Plotly trace dictionaries.')
    _nb_publish({'application/vnd.plotly.v1+json':{'data':list(data),'layout':layout or {}},'text/plain':'Interactive Plotly chart'})
import orbit_notebook as _nb_module
_nb_module.plot=_nb_plot
