// Ponte entre a Plateia e o tradutor. Uma frase entra, voltam várias hipóteses com a sua nota.
#include <jni.h>
#include <memory>
#include <string>
#include <vector>
#include <ctranslate2/translator.h>
#include <sentencepiece_processor.h>

struct Motor { std::unique_ptr<ctranslate2::Translator> t; sentencepiece::SentencePieceProcessor de, para; };
static std::string letras(JNIEnv* e, jbyteArray a) { std::string s(e->GetArrayLength(a), 0); e->GetByteArrayRegion(a, 0, s.size(), reinterpret_cast<jbyte*>(&s[0])); return s; }
static jbyteArray bytes(JNIEnv* e, const std::string& s) { jbyteArray a = e->NewByteArray(s.size()); if (a) e->SetByteArrayRegion(a, 0, s.size(), reinterpret_cast<const jbyte*>(s.data())); return a; }
static void falha(JNIEnv* e, const std::string& s) { e->ThrowNew(e->FindClass("java/io/IOException"), s.c_str()); }

extern "C" JNIEXPORT jlong JNICALL Java_pt_fortyplanner_plateia_Tradutor_abre(JNIEnv* e, jclass, jbyteArray pasta, jint fios) {
  try {
    std::string p = letras(e, pasta); auto m = std::make_unique<Motor>();
    if (!m->de.Load(p + "/source.spm").ok() || !m->para.Load(p + "/target.spm").ok()) { falha(e, "spm"); return 0; }
    ctranslate2::ReplicaPoolConfig c; c.num_threads_per_replica = fios;
    m->t = std::make_unique<ctranslate2::Translator>(p, ctranslate2::Device::CPU, ctranslate2::ComputeType::INT8, std::vector<int>{0}, false, c);
    return reinterpret_cast<jlong>(m.release());
  } catch (const std::exception& x) { falha(e, x.what()); return 0; }
}
// Cada resposta: uma linha por hipótese, «nota<tab>texto».
extern "C" JNIEXPORT jobjectArray JNICALL Java_pt_fortyplanner_plateia_Tradutor_traduz(JNIEnv* e, jclass, jlong h, jobjectArray frases, jint feixe) {
  try {
    auto* m = reinterpret_cast<Motor*>(h); int n = e->GetArrayLength(frases); std::vector<std::vector<std::string>> q(n);
    for (int i = 0; i < n; i++) { auto a = static_cast<jbyteArray>(e->GetObjectArrayElement(frases, i)); std::vector<std::string> p; m->de.Encode(letras(e, a), &p).IgnoreError(); e->DeleteLocalRef(a); if (p.size() > 200) p.resize(200); q[i].push_back(">>por<<"); for (auto& s : p) q[i].push_back(s); q[i].push_back("</s>"); }
    ctranslate2::TranslationOptions o; o.beam_size = feixe; o.num_hypotheses = feixe; o.return_scores = true; o.max_decoding_length = 160;
    auto r = m->t->translate_batch(q, o, 1024, ctranslate2::BatchType::Tokens);
    jobjectArray s = e->NewObjectArray(n, e->FindClass("[B"), nullptr);
    for (int i = 0; i < n; i++) {
      std::string l;
      for (size_t k = 0; k < r[i].hypotheses.size(); k++) { std::vector<std::string> p; for (auto& w : r[i].hypotheses[k]) if (w != "</s>" && w != "<pad>") p.push_back(w); std::string t; m->para.Decode(p, &t).IgnoreError(); l += std::to_string(r[i].scores[k]) + "\t" + t + "\n"; }
      jbyteArray b = bytes(e, l); e->SetObjectArrayElement(s, i, b); e->DeleteLocalRef(b);
    }
    return s;
  } catch (const std::exception& x) { falha(e, x.what()); return nullptr; }
}
extern "C" JNIEXPORT void JNICALL Java_pt_fortyplanner_plateia_Tradutor_fecha(JNIEnv*, jclass, jlong h) { delete reinterpret_cast<Motor*>(h); }
