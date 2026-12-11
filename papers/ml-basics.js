window.NOTEBOOK.push({
  id:'ml-basics',
  title:'机器学习与神经网络：从一次预测到一次学习',
  short:'机器学习与神经网络基础',
  category:'基础 · 从零开始',
  original:'Machine learning & neural networks — foundations',
  meta:'原创基础讲解 · 2026-12-11 · 建议按顺序阅读',
  sections:[
    {id:'task',title:'机器学习到底在做什么',source:'基础概念 · 监督学习',html:`
      <p>先看一个具体任务：给定试样的应变、打印温度和打印速度，预测应力。传统编程通常由人直接写出输入与输出之间的规则；机器学习则先选择一类带参数的函数，再用已有样本调整参数，使预测逐渐接近观测。</p>
      <div class="equation"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow><mover><mi>y</mi><mo>^</mo></mover><mo>=</mo><mi>f</mi><mo>(</mo><mi>x</mi><mo>;</mo><mi>θ</mi><mo>)</mo></mrow></math></div>
      <p><b>x</b> 是输入，<b>y</b> 是真实结果，<b>ŷ</b> 是预测，<b>θ</b> 是模型参数。训练就是寻找一组表现较好的 θ。</p>
      <p><b>样本</b>是一条完整记录；<b>特征</b>是用于预测的输入；<b>标签</b>是训练时已知的目标答案。预测连续数值叫回归，预测类别叫分类。本文用回归串起完整流程。</p>
      <div class="callout">机器学习的基本闭环：输入 → 模型 → 预测 → 与答案比较 → 调整参数。</div>`},
    {id:'neuron',title:'一个神经元：权重、偏置与激活',source:'基础概念 · 前向计算',html:`
      <div class="equation"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow><mi>z</mi><mo>=</mo><msub><mi>w</mi><mn>1</mn></msub><msub><mi>x</mi><mn>1</mn></msub><mo>+</mo><msub><mi>w</mi><mn>2</mn></msub><msub><mi>x</mi><mn>2</mn></msub><mo>+</mo><mi>b</mi><mo>,</mo><mspace width="1em"/><mi>a</mi><mo>=</mo><mi>φ</mi><mo>(</mo><mi>z</mi><mo>)</mo></mrow></math></div>
      <p>神经元先对输入加权求和，再加偏置 b，最后通过激活函数 φ。权重控制输入在这一计算中的贡献；偏置允许整体平移；激活函数把加权和转换成输出。</p>
      <p>教学算例：x₁=2、x₂=1，w₁=0.5、w₂=−1、b=0.2，则 z=0.2。若 φ 是 ReLU，a=max(0,z)=0.2；若 z=−0.3，输出为 0。</p>
      <p>权重较大不一定说明特征更重要，因为特征单位、尺度和相关性都会影响权重。温度数百、应变零点零几时，直接比较权重尤其容易误判。</p>`},
    {id:'network',title:'从神经元到网络：隐藏层有什么用',source:'基础概念 · 网络结构',html:`
      <p>多个神经元组成一层，前一层输出进入下一层，就形成神经网络。输入层承接特征，隐藏层做中间变换，输出层产生预测。一个小型回归网络可以有 3 个输入、8 个隐藏单元和 1 个输出。</p>
      <div class="callout">输入 x → 加权与激活 → 中间表示 h → 输出 ŷ → 与标签 y 比较</div>
      <p>隐藏层不是预先规定的“弹性区”或“塑性区”。普通网络的中间数值由训练自动形成，不一定有直接物理含义。PIML 额外嵌入物理关系，正是为了给学习过程加入已知结构。</p>
      <p>如果每层都只有线性或仿射变换，多层连起来仍等价于一个仿射变换。非线性激活让网络能组合出弯曲、分段和更复杂的映射。网络越深越宽也不保证越准确。</p>`},
    {id:'loss',title:'损失函数：怎样告诉模型哪里错了',source:'基础概念 · 误差与目标',html:`
      <p>预测后需要一个数衡量它与标签的差别。回归常用均方误差 MSE：逐点求差、平方，再取平均。</p>
      <div class="equation"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow><mi>L</mi><mo>=</mo><mfrac><mn>1</mn><mi>N</mi></mfrac><munderover><mo>∑</mo><mrow><mi>i</mi><mo>=</mo><mn>1</mn></mrow><mi>N</mi></munderover><msup><mrow><mo>(</mo><msub><mover><mi>y</mi><mo>^</mo></mover><mi>i</mi></msub><mo>−</mo><msub><mi>y</mi><mi>i</mi></msub><mo>)</mo></mrow><mn>2</mn></msup></mrow></math></div>
      <p>若标签是 [2,4]，预测是 [1,5]，误差为 [−1,1]，MSE=(1+1)/2=1。平方避免正负误差抵消，也更重地惩罚大偏差。</p>
      <p>损失函数是训练时优化的目标；评价指标用于判断结果是否有用。可以用 MSE 训练，同时报告 MAE、RMSE。分类通常使用交叉熵，不能不看任务就套同一种损失。</p>`},
    {id:'gradient',title:'一次真正的学习：手算梯度下降',source:'教学算例 · 一次参数更新',html:`
      <p>使用最简单的模型 ŷ=wx+b。只有一个训练样本 x=2、y=4，初值 w=1、b=0。预测 ŷ=2，平方损失 L=(2−4)²=4。</p>
      <p>梯度描述参数略微变化时损失怎样变化。此时 ∂L/∂w=2(ŷ−y)x=−8，∂L/∂b=2(ŷ−y)=−4。负号表示在当前位置增加参数会降低损失。</p>
      <div class="equation"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow><msub><mi>θ</mi><mtext>new</mtext></msub><mo>=</mo><msub><mi>θ</mi><mtext>old</mtext></msub><mo>−</mo><mi>η</mi><mo>∇</mo><mi>L</mi></mrow></math></div>
      <p>取学习率 η=0.1：新 w=1.8，新 b=0.4。两项都使用更新前的梯度同时更新。新预测为 4，损失变成 0。</p>
      <p>一步恰好拟合是数字设置的巧合。真实数据有很多样本与噪声，通常要反复更新。学习率太大可能震荡，太小则收敛慢。η 是超参数，w、b 是模型参数。</p>`},
    {id:'training',title:'反向传播与训练循环',source:'基础概念 · 从一批数据到一个 epoch',html:`
      <p>多层网络中，损失经过许多中间计算才依赖某个权重。反向传播利用链式法则，从损失向前逐层计算梯度；优化器利用梯度更新参数。前者计算方向信息，后者决定更新方式。</p>
      <ol><li>取一批输入及标签。</li><li>前向传播得到预测。</li><li>计算损失。</li><li>清除旧梯度并反向传播。</li><li>优化器更新参数，然后重复。</li></ol>
      <p>Batch 是一次更新使用的一批样本；epoch 表示完整遍历一次训练集。100 个样本、batch size=10，遍历一轮通常包含 10 次更新。</p>
      <p>预测新样本称为推理：只进行前向计算，不需要新样本的标签，也不更新参数。训练需要答案纠错，推理需要模型自己给答案。</p>`},
    {id:'generalization',title:'训练、验证和测试：怎样知道真的学会了',source:'基础概念 · 泛化与过拟合',html:`
      <p>训练集用于更新参数；验证集用于选择模型、学习率或停止时机；测试集用于最终评价，不应反复用于调参。训练误差低，只说明模型能解释见过的数据。</p>
      <p>过拟合是模型把训练样本的偶然细节与噪声也学进去，新样本表现变差。常见信号是训练损失继续下降，验证损失却开始上升。欠拟合则是训练和验证都差。</p>
      <p>标准化能让不同量纲输入处于相近尺度，但均值和标准差只应由训练集计算，再应用到验证与测试集。先用全部数据拟合预处理会造成信息泄漏。</p>
      <div class="callout">材料曲线要按独立试样划分。同一条曲线的相邻点高度相关，随机分到训练和测试两边会让测试过于容易。1000 个曲线点不等于 1000 件独立试样。</div>`},
    {id:'connect',title:'回到论文：LSTM、PIML 与迁移学习',source:'连接 notebook 中已有两篇论文',html:`
      <p><b>LSTM</b> 是为序列设计的网络，保留记忆状态处理前后关系。它仍遵循输入、预测、损失、梯度、更新这一训练流程。</p>
      <p><b>PIML</b> 在普通学习流程中加入物理知识。损失函数式加入物理残差；激活函数式用物理关系生成输出。阅读时要问：哪些量由网络预测，物理关系在哪一步参与？</p>
      <p><b>迁移学习</b> 先在源数据上得到权重，再作为目标模型的起点，用目标数据微调。迁移的是训练参数，不是某个样本的答案；源数据不合适时可能负迁移。</p>
      <details><summary>自检：损失为零，是否说明模型可靠？</summary><p>不一定。它可能只在训练样本上为零，还要看独立测试、数据划分和目标使用条件。</p></details>
      <details><summary>自检：反向传播会直接改权重吗？</summary><p>它主要计算梯度；参数更新由优化器完成，训练框架通常把两步分开。</p></details>
      <details><summary>自检：隐藏单元一定对应物理机制吗？</summary><p>不一定。普通隐藏表示通常没有预先规定的物理含义，需要专门约束与额外验证。</p></details>`}
  ]
});
