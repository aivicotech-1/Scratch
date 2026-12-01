"""Small Python-backed notebook widgets; persisted views are inert until rerun."""
import uuid as _nb_uuid
import inspect as _nb_inspect
import contextlib as _nb_context
if '_nb_widgets' not in globals(): _nb_widgets={}

def _nb_slider(min=0,max=100,step=1,value=None,label=''):
    import math
    numbers=[min,max,step,min if value is None else value]
    if not all(isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x) for x in numbers) or max<=min or step<=0 or not min<=numbers[3]<=max:
        raise ValueError('Slider needs finite min < max, positive step, and a value within the range.')
    return {'kind':'slider','min':min,'max':max,'step':step,'value':numbers[3],'label':str(label)}
def _nb_dropdown(options,value=None,label=''):
    options=list(options)
    if not options or len(options)>100 or any(not isinstance(x,(str,int,float,bool)) for x in options):raise ValueError('Dropdown needs 1–100 text or number options.')
    if value is None:value=options[0]
    if value not in options:raise ValueError('Choose a dropdown value from its options.')
    return {'kind':'dropdown','options':options,'value':value,'label':str(label)}
def _nb_checkbox(value=False,label=''):
    return {'kind':'checkbox','value':bool(value),'label':str(label)}
def _nb_button(label='Run'):
    return {'kind':'button','value':False,'label':str(label)}

def _nb_interact(function,**controls):
    if not callable(function) or not 1<=len(controls)<=20:raise ValueError('interact needs a function and 1–20 controls.')
    for name,control in controls.items():
        if not name.isidentifier() or not isinstance(control,dict) or control.get('kind') not in ('slider','dropdown','checkbox','button'):raise ValueError('Use slider(), dropdown(), checkbox() or button() for controls.')
    widget_id=str(_nb_uuid.uuid4())
    _nb_widgets[widget_id]=(function,controls)
    data={'id':widget_id,'controls':controls,'values':{k:c['value'] for k,c in controls.items()},'outputs':[]}
    _nb_publish({'application/vnd.blocks-orbit.widget+json':data,'text/plain':'Interactive Python controls: '+', '.join(controls)})
    return None

async def _nb_widget_update(widget_id,values):
    if widget_id not in _nb_widgets:raise ValueError('Run the widget cell again after restarting Python.')
    function,controls=_nb_widgets[widget_id]
    if set(values)!=set(controls):raise ValueError('Widget values do not match its controls.')
    for name,c in controls.items():
        v=values[name]
        if c['kind']=='slider':
            import math
            if isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or not c['min']<=v<=c['max']:raise ValueError('Slider value is outside its range.')
            if all(isinstance(c[k],int) for k in ('min','max','step')):values[name]=int(round(v))
        elif c['kind']=='dropdown' and v not in c['options']:raise ValueError('Invalid dropdown option.')
        elif c['kind'] in ('checkbox','button') and not isinstance(v,bool):raise ValueError('Expected a checkbox/button boolean.')
    outputs=[];stdout=_nb_io.StringIO();stderr=_nb_io.StringIO()
    global _nb_send
    original=_nb_send
    def collect(output):
        if output.get('output_type')=='clear_output':outputs.clear()
        elif output.get('output_type')=='update_display_data':outputs.append({**output,'output_type':'display_data'})
        else:outputs.append(output)
    _nb_send=collect
    try:
        with _nb_context.redirect_stdout(stdout),_nb_context.redirect_stderr(stderr):
            value=function(**values)
            if _nb_inspect.isawaitable(value):value=await value
            if value is not None:
                data,metadata=_nb_format(value);_nb_publish(data,metadata)
    except Exception as error:
        outputs.append({'output_type':'error','ename':type(error).__name__,'evalue':str(error),'traceback':_nb_traceback.format_exception(type(error),error,error.__traceback__)})
    finally:_nb_send=original
    streams=[{'output_type':'stream','name':name,'text':stream.getvalue()} for name,stream in [('stdout',stdout),('stderr',stderr)]]
    result={'values':values,'outputs':[o for o in streams if o['text']]+outputs}
    if len(_nb_json.dumps(result))>8000000:raise ValueError('Widget output exceeds 8 MB.')
    return result

import orbit_notebook as _nb_module
for _name,_value in {'slider':_nb_slider,'dropdown':_nb_dropdown,'checkbox':_nb_checkbox,'button':_nb_button,'interact':_nb_interact}.items():setattr(_nb_module,_name,_value)
