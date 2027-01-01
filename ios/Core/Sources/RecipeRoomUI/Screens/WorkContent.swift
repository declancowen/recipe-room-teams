import SwiftUI

struct TaskListContent: View {
    let screen: ScreenID
    let data: ScreenData
    let actions: ScreenActions
    @LocalState private var tab = 0
    var body: some View {
        VStack(alignment:.leading,spacing:Metrics.large) {
            if screen == .myTasks {
                HStack { Text(data.subtitle.isEmpty ? Words.MyTasks.MY_TASKS.nToday("0") : data.subtitle).foregroundStyle(Tokens.ink3.color); Spacer(); if data.canCreate { RoomButton(title:Words.Common.MAKE.newTask,icon:.plus,primary:true) { actions.open(.newTask,nil) } } }
                Picker(Words.Common.PLACES.myTasks,selection:$tab) {
                    Text(Words.MyTasks.MY_TASKS.assigned).tag(0)
                    Text(Words.MyTasks.MY_TASKS.created).tag(1)
                    Text(Words.MyTasks.MY_TASKS.subscribed).tag(2)
                }.pickerStyle(.segmented).tint(Tokens.accent.color)
            } else {
                HStack {
                    Chip(text:Words.Common.ACTS.list,icon:.task)
                    Spacer()
                    IconButton(icon:.board,label:ScreenID.board.title) { actions.open(.board,nil) }
                    IconButton(icon:.filter,label:ScreenID.filters.title) { actions.open(.filters,nil) }
                    if data.canCreate { IconButton(icon:.plus,label:ScreenID.newTask.title) { actions.open(.newTask,nil) } }
                }
            }
            Panel {
                HStack { Glyph(.statusBacklog); Text(NativeWords.backlog).fontWeight(.semibold); Text(String(data.rows.count)).foregroundStyle(Tokens.ink3.color); Spacer() }.padding(Metrics.medium).background(Tokens.band.color)
                ForEach(data.rows) { row in
                    DisplayRowContent(row:row) { actions.open(.task,row.id) }
                    Rule()
                }
            }
        }.padding(Metrics.gutter)
    }
}
struct ProjectsContent: View {
    let data: ScreenData
    let actions: ScreenActions
    var body: some View {
        VStack(alignment:.leading,spacing:Metrics.large) {
            HStack { Text(String(data.rows.count)).foregroundStyle(Tokens.ink3.color); Spacer(); if data.canCreate { RoomButton(title:Words.Common.MAKE.newProject,icon:.plus,primary:true) { actions.open(.newProject,nil) } } }
            ForEach(data.rows) { row in
                Panel {
                    DisplayRowContent(row:row) { actions.open(.taskList,row.id) }
                }
            }
            DisclosureGroup(NativeWords.archived) { Text(Words.Projects.PROJECTS_SAID.noProjectsYet).foregroundStyle(Tokens.ink3.color).padding(Metrics.medium) }.padding(.top,Metrics.small)
        }.padding(Metrics.gutter)
    }
}
struct TaskContent: View {
    let data: ScreenData
    let actions: ScreenActions
    @Environment(\.form) private var form
    var body: some View {
        VStack(alignment:.leading,spacing:Metrics.section) {
            Text(data.subtitle.isEmpty ? (data.state == .long ? SampleData.longTitle : SampleData.taskTitle) : data.subtitle).roomType(.title).fontWeight(.semibold).fixedSize(horizontal:false,vertical:true)
            LazyVGrid(columns:[GridItem(.adaptive(minimum:Metrics.touch*2.5),alignment:.leading)],alignment:.leading,spacing:Metrics.small) {
                ForEach(Array(data.facts.enumerated()),id:\.offset) { index,fact in Chip(text:fact,icon:[Icon.statusBacklog,.person,.label,.priority,.calendar][min(index,4)]) }
            }
            VStack(alignment:.leading,spacing:Metrics.medium) {
                Text(NativeWords.description).fontWeight(.semibold)
                if data.blocks.isEmpty { Text(Words.Common.MAKE.whatIsThisAbout).foregroundStyle(Tokens.ink3.color) }
                else { RichContent(blocks:data.blocks,actions:actions) }
            }
            VStack(alignment:.leading,spacing:Metrics.medium) {
                HStack { Text(Words.Common.MORE.subTasks).fontWeight(.semibold); Text("0/0").foregroundStyle(Tokens.ink3.color) }
                RoomButton(title:Words.Common.MORE.addSubTask,icon:.plus,action:actions.future)
            }
            HStack {
                Text(Words.Common.HEADS.comments).fontWeight(.medium)
                Spacer()
                IconButton(icon:.clock,label:ScreenID.hours.title) { actions.open(.hours,nil) }
                IconButton(icon:.more,label:Words.Common.MORE.history) { actions.open(.activity,nil) }
            }
            Rule()
            ComposerContent(placeholder:NativeWords.commentPlaceholder,actions:actions)
            ForEach(data.messages.prefix(2)) { MessageContent(message:$0,actions:actions) }
        }.padding(Metrics.gutter).frame(maxWidth:Tokens.measure,alignment:.leading).frame(maxWidth:.infinity,alignment:.top)
    }
}
struct BoardContent: View {
    let data: ScreenData
    let actions: ScreenActions
    @Environment(\.form) private var form
    var body: some View {
        GeometryReader { size in
            ScrollView(.horizontal) {
                HStack(alignment:.top,spacing:Metrics.medium) {
                    ForEach([NativeWords.backlog,NativeWords.doing,NativeWords.done],id:\.self) { title in
                        VStack(alignment:.leading,spacing:Metrics.medium) {
                            HStack { Glyph(title == NativeWords.done ? .task : .statusBacklog); Text(title).fontWeight(.semibold); Spacer(); Text(title == NativeWords.backlog ? String(data.rows.count) : "0").foregroundStyle(Tokens.ink3.color) }.padding(Metrics.medium)
                            ForEach(title == NativeWords.backlog ? data.rows : []) { row in
                                Panel { DisplayRowContent(row:row) { actions.open(.task,row.id) } }
                            }
                            Spacer(minLength:Metrics.large)
                        }.padding(Metrics.small).frame(width:form == .compact ? max(Metrics.touch,size.size.width-Metrics.gutter*2) : Metrics.sidebar).background(Tokens.sunken.color).clipShape(RoundedRectangle(cornerRadius:Tokens.rField))
                    }
                }.padding(Metrics.gutter)
            }
        }.frame(minHeight:Metrics.touch*8)
    }
}
struct RichContent: View {
    let blocks: [ReadBlock]
    let actions: ScreenActions
    var body: some View {
        VStack(alignment:.leading,spacing:Metrics.medium) {
            ForEach(blocks) { block in
                switch block {
                case .paragraph(_,let text): Text(text).fixedSize(horizontal:false,vertical:true)
                case .heading(_,let text): Text(text).roomType(.heading).fontWeight(.semibold).padding(.top,Metrics.medium)
                case .bullet(_,let text): HStack(alignment:.top,spacing:Metrics.small) { Text("•"); Text(text).fixedSize(horizontal:false,vertical:true) }
                case .quote(_,let text): HStack { Rectangle().fill(Tokens.lineStrong.color).frame(width:Metrics.tiny); Text(text).foregroundStyle(Tokens.ink2.color).fixedSize(horizontal:false,vertical:true) }.padding(.vertical,Metrics.small)
                case .code(_,let text): ScrollView(.horizontal) { Text(text).roomType(.mono).textSelection(.enabled).padding(Metrics.medium) }.background(Tokens.sunken.color).clipShape(RoundedRectangle(cornerRadius:Tokens.rField))
                case .reference(_,let text,let target): RoomButton(title:text,icon:.task) { actions.open(target,nil) }
                case .attachment(let id,let name): RoomButton(title:name,icon:.attachment) { actions.open(.filePreview,id) }
                case .unknown(_,let name): Panel { VStack(alignment:.leading,spacing:Metrics.small) { Text(NativeWords.webEditor).fontWeight(.medium); Text(name).roomType(.mono).foregroundStyle(Tokens.ink3.color); RoomButton(title:NativeWords.openWeb,icon:.globe,action:actions.future) }.padding(Metrics.medium) }
                }
            }
        }.foregroundStyle(Tokens.ink.color)
    }
}
struct ReadingContent: View {
    let data: ScreenData
    let actions: ScreenActions
    var body: some View {
        VStack(alignment:.leading,spacing:Metrics.large) {
            Text(data.title).roomType(.title).fontWeight(.semibold).fixedSize(horizontal:false,vertical:true)
            Text(data.subtitle.isEmpty ? SampleData.people[1].title : data.subtitle).roomType(.small).foregroundStyle(Tokens.ink3.color)
            RichContent(blocks:data.blocks,actions:actions)
            RoomButton(title:NativeWords.openWeb,icon:.globe,action:actions.future)
            SectionLabel(text:NativeWords.discussion)
            ForEach(data.messages.prefix(2)) { MessageContent(message:$0,actions:actions) }
        }.padding(Metrics.gutter).frame(maxWidth:Tokens.measure,alignment:.leading).frame(maxWidth:.infinity)
    }
}
