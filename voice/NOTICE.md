# Диктування: сторонні складники

- **Модель розпізнавання мовлення**: NVIDIA NeMo FastConformer CTC (be, de, en, es, fr, hr, it, pl, ru, uk), © NVIDIA, ліцензія [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Використано перетворену у формат ONNX (int8) версію з проєкту [k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx). Зміни: файл стиснуто gzip і поділено на дві частини, `model.0.bin` та `model.1.bin`.
- **ONNX Runtime Web** 1.31.1, © Microsoft, ліцензія [MIT](https://github.com/microsoft/onnxruntime/blob/main/LICENSE).

Решту коду в цій теці (`voice.js`, `worker.js`, `asr.js`, `mic.js`) написано для Redagalus.
