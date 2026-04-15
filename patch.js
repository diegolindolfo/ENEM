const fs = require('fs');
const content = fs.readFileSync('src/pages/student/NewEssay.tsx', 'utf8');

const anchor1 = '{/* STEP 3: WRITING (DISTRACTION FREE / GUIDED REWRITE) */}';
const parts1 = content.split(anchor1);

let newContent = parts1[0] + `{/* STEP 3: WRITING (DISTRACTION FREE / GUIDED REWRITE) */}
        {step === 'write' && (
          <div className="flex-1 flex flex-col lg:flex-row h-full min-h-0 bg-[#080e1a] rounded-3xl overflow-hidden shadow-2xl border border-gray-800">
            {/* Simulador Area */}
            <div className="flex-1 p-0 m-0 w-full h-full relative overflow-hidden">
              <Simulador 
                text={text}
                onTextChange={setText}
                title={essayTitle}
                onTitleChange={setEssayTitle}
                studentName={userProfile?.name}
                themeTitle={activeTheme?.title}
                themePrompt={activeTheme?.prompt}
                onSubmit={handleSubmit}
                isSubmitting={loading}
                aiAnalysis={aiAnalysis}
                isAnalyzing={isAnalyzing}
                timeElapsed={timeElapsed}
                onImageUpload={handleImageUpload}
                isUploading={isUploading}
              />
            </div>

            {/* Desktop Sidebar for Rewrite Feedback */}
            {rewriteOf && (
              <div className="hidden lg:flex lg:w-80 shrink-0 flex-col bg-[#0a1422] border-l border-[#1d3352] overflow-hidden h-full">
                <div className="bg-[#0b1828] px-4 py-3 text-[#e8f0fa] border-b border-[#1d3352]">
                  <h3 className="font-bold text-sm flex items-center">
                    <RefreshCw className="w-4 h-4 mr-2 text-[#7cb4f0]" />
                    Guia de Reescrita
                  </h3>
                </div>
                <div className="flex-1 overflow-y-auto p-5 space-y-6">
                  <div>
                    <h4 className="text-[9px] font-black text-[#5a7590] uppercase tracking-widest mb-2">Texto Original</h4>
                    <div className="bg-[#060f1b] p-4 rounded-xl border border-[#1a2d42] text-sm text-[#8aa0b8] leading-relaxed whitespace-pre-wrap italic font-serif">
                      {originalEssay?.text}
                    </div>
                  </div>
                  
                  {originalCorrection && (
                    <div className="space-y-5">
                      <div>
                        <h4 className="text-[9px] font-black text-[#7cb4f0] uppercase tracking-widest mb-2">Feedback do Corretor</h4>
                        <div className="bg-[#060c18] p-4 rounded-xl border border-[#1d3352] text-sm text-[#dde3ef] leading-relaxed whitespace-pre-wrap">
                          {originalCorrection.feedback}
                        </div>
                      </div>
                      
                      {originalCorrection.annotations && originalCorrection.annotations.length > 0 && (
                        <div className="space-y-3">
                          <h4 className="text-[9px] font-black text-[#5a7590] uppercase tracking-widest mb-1">Comentários Específicos</h4>
                          {originalCorrection.annotations.map((ann, idx) => (
                            <div key={idx} className="bg-[#060f1b] p-3 rounded-xl border border-[#1a2d42]">
                              <p className="text-[10px] text-[#5a7590] italic mb-1">"{ann.text}"</p>
                              <p className="text-xs text-[#c8d4e0] font-medium leading-relaxed">{ann.comment}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
`;

fs.writeFileSync('src/pages/student/NewEssay.tsx', newContent);
console.log('Patched automatically');
