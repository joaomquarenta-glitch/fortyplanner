import onnxruntime as ort,time,os
from onnxruntime.quantization import quantize_dynamic,QuantType
from onnxruntime.quantization.shape_inference import quant_pre_process
for f in('visual','textual'):
    s=ort.InferenceSession(f'b32-{f}.onnx'); print([(i.name,i.shape,i.type) for i in s.get_inputs()+s.get_outputs()])
quant_pre_process('b32-visual.onnx','pre.onnx',skip_symbolic_shape=True)
quantize_dynamic('pre.onnx','b32-q8.onnx',weight_type=QuantType.QUInt8,op_types_to_quantize=['MatMul','Gather','Gemm'],per_channel=False)
print(os.path.getsize('b32-q8.onnx')/1e6)
